import { BadRequestException, ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import * as argon2 from 'argon2';
import { PrismaService } from '../../database/prisma.service';
const digits = (value: string) => value.replace(/\\D/g, '');
type Tx = Prisma.TransactionClient;
@Injectable()
export class LoyaltyService {
  constructor(private readonly prisma: PrismaService, private readonly jwt: JwtService, private readonly config: ConfigService) {}
  private secret() { return this.config.get<string>('jwt.accessSecret') ?? 'dev-access-secret'; }
  async register(slug: string, input: { name: string; phone: string; password: string }) {
    const settings = await this.prisma.companySettings.findFirst({ where: { publicMenuSlug: slug, publicMenuEnabled: true }, include: { company: true } });
    if (!settings?.company.active) throw new BadRequestException('Cardápio não encontrado ou indisponível.');
    const phone = digits(input.phone);
    if (phone.length < 10 || phone.length > 13) throw new BadRequestException('Informe um telefone válido com DDD.');
    if (input.password.length < 8) throw new BadRequestException('A senha deve ter pelo menos 8 caracteres.');
    const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id });
    const result = await this.prisma.$transaction(async tx => {
      const candidates = await tx.customer.findMany({ where: { companyId: settings.companyId, deletedAt: null, phone: { not: null } }, select: { id: true, name: true, phone: true } });
      let customer = candidates.find(c => digits(c.phone ?? '') === phone);
      if (!customer) customer = await tx.customer.create({ data: { companyId: settings.companyId, name: input.name.trim(), phone } });
      else if (customer.name !== input.name.trim()) customer = await tx.customer.update({ where: { id: customer.id }, data: { name: input.name.trim() } });
      const existing = await tx.customerAccount.findFirst({ where: { companyId: settings.companyId, OR: [{ customerId: customer.id }, { phoneNormalized: phone }] } });
      if (existing) throw new ConflictException('Já existe uma conta vinculada a este telefone.');
      const account = await tx.customerAccount.create({ data: { companyId: settings.companyId, customerId: customer.id, phoneNormalized: phone, passwordHash } });
      await tx.loyaltyProgram.upsert({ where: { companyId: settings.companyId }, create: { companyId: settings.companyId }, update: {} });
      await tx.loyaltyWallet.upsert({ where: { customerId: customer.id }, create: { companyId: settings.companyId, customerId: customer.id }, update: {} });
      return { account, customer };
    });
    return this.issueCustomerToken(result.account.id, result.customer.id, settings.companyId, result.customer.name, phone);
  }
  async login(slug: string, phoneInput: string, password: string) {
    const settings = await this.prisma.companySettings.findFirst({ where: { publicMenuSlug: slug, publicMenuEnabled: true }, select: { companyId: true, company: { select: { active: true } } } });
    if (!settings?.company.active) throw new UnauthorizedException('Credenciais inválidas.');
    const phone = digits(phoneInput);
    const account = await this.prisma.customerAccount.findFirst({ where: { companyId: settings.companyId, phoneNormalized: phone, active: true }, include: { customer: true } });
    if (!account || !(await argon2.verify(account.passwordHash, password))) throw new UnauthorizedException('Credenciais inválidas.');
    await this.prisma.customerAccount.update({ where: { id: account.id }, data: { lastLoginAt: new Date() } });
    return this.issueCustomerToken(account.id, account.customerId, settings.companyId, account.customer.name, phone);
  }
  private async issueCustomerToken(accountId: string, customerId: string, companyId: string, name: string, phone: string) {
    const accessToken = await this.jwt.signAsync({ sub: accountId, customerId, companyId, name, phone, type: 'customer' }, { secret: this.secret(), expiresIn: '8h' });
    return { accessToken, tokenType: 'Bearer', expiresIn: 28800, customer: { id: customerId, name, phone } };
  }
  async customerSummary(companyId: string, customerId: string) {
    const [wallet, program, rewards] = await Promise.all([
      this.prisma.loyaltyWallet.findFirst({ where: { companyId, customerId }, include: { transactions: { orderBy: { createdAt: 'desc' }, take: 20 } } }),
      this.prisma.loyaltyProgram.findUnique({ where: { companyId } }),
      this.prisma.loyaltyReward.findMany({ where: { companyId, active: true }, orderBy: { pointsCost: 'asc' } }),
    ]);
    return { enabled: program?.enabled ?? false, pointsPerCurrencyUnit: program?.pointsPerCurrencyUnit ?? 1, balance: wallet?.balance ?? 0, lifetimeEarned: wallet?.lifetimeEarned ?? 0, lifetimeRedeemed: wallet?.lifetimeRedeemed ?? 0, reward: { points: program?.defaultRewardPoints ?? 100, discountValue: Number(program?.defaultRewardValue ?? 5) }, rewards, transactions: wallet?.transactions ?? [] };
  }
  async listTransactions(companyId: string, customerId: string) {
    const wallet = await this.prisma.loyaltyWallet.findFirst({ where: { companyId, customerId } });
    if (!wallet) return [];
    return this.prisma.loyaltyTransaction.findMany({ where: { companyId, walletId: wallet.id }, orderBy: { createdAt: 'desc' }, take: 100 });
  }
  async awardForPaidOrder(tx: Tx, companyId: string, orderId: string) {
    const order = await tx.order.findFirst({ where: { id: orderId, companyId }, include: { customer: { include: { account: true } } } });
    if (!order?.customer?.account?.active || order.status === 'CANCELLED') return 0;
    const program = await tx.loyaltyProgram.upsert({ where: { companyId }, create: { companyId }, update: {} });
    if (!program.enabled) return 0;
    const idempotencyKey = `earn:${order.id}`;
    if (await tx.loyaltyTransaction.findFirst({ where: { companyId, idempotencyKey } })) return 0;
    const eligibleAmount = Math.max(0, Number(order.subtotal) + Number(order.additionsTotal) - Number(order.discountTotal));
    const points = Math.floor(eligibleAmount * program.pointsPerCurrencyUnit);
    if (points <= 0) return 0;
    const wallet = await tx.loyaltyWallet.upsert({ where: { customerId: order.customerId! }, create: { companyId, customerId: order.customerId! }, update: {} });
    await tx.loyaltyTransaction.create({ data: { companyId, walletId: wallet.id, orderId, type: 'EARN', points, description: `Pontos do pedido ${order.orderNumber}`, idempotencyKey } });
    await tx.loyaltyWallet.update({ where: { id: wallet.id }, data: { balance: { increment: points }, lifetimeEarned: { increment: points } } });
    return points;
  }
  async reverseForRefund(tx: Tx, companyId: string, orderId: string, refundId: string, cumulativeRefunded: Prisma.Decimal) {
    const earned = await tx.loyaltyTransaction.findFirst({ where: { companyId, orderId, type: 'EARN' } });
    if (!earned) return 0;
    const order = await tx.order.findFirst({ where: { id: orderId, companyId } });
    if (!order || Number(order.total) <= 0) return 0;
    const previous = await tx.loyaltyTransaction.aggregate({ where: { companyId, orderId, type: 'REFUND_REVERSAL' }, _sum: { points: true } });
    const alreadyReversed = Math.abs(previous._sum.points ?? 0);
    const target = Math.min(earned.points, Math.floor(earned.points * Math.min(1, Number(cumulativeRefunded) / Number(order.total))));
    const points = Math.max(0, target - alreadyReversed);
    if (!points) return 0;
    const wallet = await tx.loyaltyWallet.findFirst({ where: { id: earned.walletId, companyId } });
    if (!wallet) return 0;
    await tx.loyaltyTransaction.create({ data: { companyId, walletId: wallet.id, orderId, type: 'REFUND_REVERSAL', points: -points, description: `Estorno proporcional do pedido ${order.orderNumber}`, idempotencyKey: `refund:${refundId}` } });
    await tx.loyaltyWallet.update({ where: { id: wallet.id }, data: { balance: { decrement: points } } });
    return points;
  }
}
