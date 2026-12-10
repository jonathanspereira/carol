import { BadRequestException, ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import { randomBytes } from 'crypto';
import * as argon2 from 'argon2';
import { PrismaService } from '../../database/prisma.service';
const digits = (value: string) => value.replace(/\D/g, '');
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

  async adminProgram(companyId: string) {
    return this.prisma.loyaltyProgram.upsert({ where: { companyId }, create: { companyId }, update: {} });
  }
  async updateAdminProgram(companyId: string, input: { enabled?: boolean; pointsPerCurrencyUnit?: number; defaultRewardPoints?: number; defaultRewardValue?: number; pointsExpirationDays?: number | null }) {
    if (input.pointsPerCurrencyUnit !== undefined && (!Number.isInteger(input.pointsPerCurrencyUnit) || input.pointsPerCurrencyUnit < 1 || input.pointsPerCurrencyUnit > 100)) throw new BadRequestException('Pontos por real deve ser um inteiro entre 1 e 100.');
    if (input.defaultRewardPoints !== undefined && (!Number.isInteger(input.defaultRewardPoints) || input.defaultRewardPoints < 1)) throw new BadRequestException('Quantidade de pontos inválida.');
    if (input.defaultRewardValue !== undefined && (!Number.isFinite(input.defaultRewardValue) || input.defaultRewardValue <= 0)) throw new BadRequestException('Valor da recompensa inválido.');
    if (input.pointsExpirationDays !== undefined && input.pointsExpirationDays !== null && (!Number.isInteger(input.pointsExpirationDays) || input.pointsExpirationDays < 1)) throw new BadRequestException('Prazo de validade inválido.');
    return this.prisma.loyaltyProgram.upsert({ where: { companyId }, create: { companyId, ...input }, update: input });
  }
  async adminRewards(companyId: string) {
    return this.prisma.loyaltyReward.findMany({ where: { companyId }, orderBy: { pointsCost: 'asc' } });
  }
  async createReward(companyId: string, input: { title: string; description?: string; pointsCost: number; discountValue: number; active?: boolean }) {
    if (!input.title.trim() || !Number.isInteger(input.pointsCost) || input.pointsCost < 1 || !Number.isFinite(input.discountValue) || input.discountValue <= 0) throw new BadRequestException('Confira nome, pontos e valor da recompensa.');
    return this.prisma.loyaltyReward.create({ data: { companyId, title: input.title.trim(), description: input.description?.trim() || null, pointsCost: input.pointsCost, discountValue: input.discountValue, active: input.active ?? true } });
  }
  async updateReward(companyId: string, id: string, input: { title?: string; description?: string | null; pointsCost?: number; discountValue?: number; active?: boolean }) {
    const current = await this.prisma.loyaltyReward.findFirst({ where: { id, companyId } });
    if (!current) throw new BadRequestException('Recompensa não encontrada.');
    if (input.pointsCost !== undefined && (!Number.isInteger(input.pointsCost) || input.pointsCost < 1)) throw new BadRequestException('Pontos inválidos.');
    if (input.discountValue !== undefined && (!Number.isFinite(input.discountValue) || input.discountValue <= 0)) throw new BadRequestException('Valor inválido.');
    return this.prisma.loyaltyReward.update({ where: { id }, data: { ...input, title: input.title?.trim(), description: input.description?.trim() } });
  }
  async adminCustomers(companyId: string) {
    const accounts = await this.prisma.customerAccount.findMany({ where: { companyId }, include: { customer: { select: { id: true, name: true, phone: true } } }, orderBy: { createdAt: 'desc' }, take: 300 });
    const wallets = await this.prisma.loyaltyWallet.findMany({ where: { companyId, customerId: { in: accounts.map(a => a.customerId) } } });
    const byCustomer = new Map(wallets.map(w => [w.customerId, w]));
    return accounts.map(a => ({ customer: a.customer, active: a.active, createdAt: a.createdAt, balance: byCustomer.get(a.customerId)?.balance ?? 0, lifetimeEarned: byCustomer.get(a.customerId)?.lifetimeEarned ?? 0, lifetimeRedeemed: byCustomer.get(a.customerId)?.lifetimeRedeemed ?? 0 }));
  }
  async redeem(companyId: string, customerId: string, rewardId: string) {
    return this.prisma.$transaction(async tx => {
      const program = await tx.loyaltyProgram.findUnique({ where: { companyId } });
      if (!program?.enabled) throw new BadRequestException('O programa de fidelidade está desativado.');
      const reward = await tx.loyaltyReward.findFirst({ where: { id: rewardId, companyId, active: true } });
      if (!reward) throw new BadRequestException('Recompensa indisponível.');
      const wallet = await tx.loyaltyWallet.findFirst({ where: { companyId, customerId } });
      if (!wallet || wallet.balance < reward.pointsCost) throw new BadRequestException('Você não possui pontos suficientes.');
      const changed = await tx.loyaltyWallet.updateMany({ where: { id: wallet.id, balance: { gte: reward.pointsCost } }, data: { balance: { decrement: reward.pointsCost }, lifetimeRedeemed: { increment: reward.pointsCost } } });
      if (!changed.count) throw new ConflictException('Seu saldo mudou. Atualize a página e tente novamente.');
      const redemption = await tx.loyaltyRedemption.create({ data: { companyId, walletId: wallet.id, rewardId: reward.id, pointsSpent: reward.pointsCost, discountValue: reward.discountValue } });
      const code = 'FID' + randomBytes(5).toString('hex').toUpperCase();
      const coupon = await tx.coupon.create({ data: { companyId, code, name: 'Resgate de fidelidade: ' + reward.title, type: 'VALUE', value: reward.discountValue, active: true, singleUse: true, customerId, loyaltyRedemptionId: redemption.id } });
      await tx.loyaltyTransaction.create({ data: { companyId, walletId: wallet.id, redemptionId: redemption.id, type: 'REDEEM', points: -reward.pointsCost, description: 'Resgate: ' + reward.title, idempotencyKey: 'redeem:' + redemption.id } });
      return { redemptionId: redemption.id, couponCode: coupon.code, discountValue: Number(coupon.value), pointsSpent: reward.pointsCost, balance: wallet.balance - reward.pointsCost, message: 'Cupom gerado. Use-o uma única vez em um pedido.' };
    }, { isolationLevel: 'Serializable' });
  }
  async adjustPoints(companyId: string, customerId: string, points: number, description: string) {
    if (!Number.isInteger(points) || points === 0 || Math.abs(points) > 100000 || !description.trim()) throw new BadRequestException('Informe uma quantidade inteira de pontos e uma justificativa.');
    return this.prisma.$transaction(async tx => {
      const customer = await tx.customer.findFirst({ where: { id: customerId, companyId, deletedAt: null } });
      if (!customer) throw new BadRequestException('Cliente não encontrado nesta loja.');
      const wallet = await tx.loyaltyWallet.upsert({ where: { customerId }, create: { companyId, customerId }, update: {} });
      if (points < 0 && wallet.balance < Math.abs(points)) throw new BadRequestException('Saldo insuficiente para este ajuste.');
      await tx.loyaltyWallet.update({ where: { id: wallet.id }, data: { balance: { increment: points }, ...(points > 0 ? { lifetimeEarned: { increment: points } } : { lifetimeRedeemed: { increment: Math.abs(points) } }) } });
      return tx.loyaltyTransaction.create({ data: { companyId, walletId: wallet.id, type: 'ADJUSTMENT', points, description: description.trim(), idempotencyKey: 'adjust:' + randomBytes(12).toString('hex') } });
    });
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
