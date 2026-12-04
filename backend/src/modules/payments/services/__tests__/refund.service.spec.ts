import { RefundService } from '../refund.service';
import { PaymentCalculationService } from '../payment-calculation.service';

describe('RefundService', () => {
  const svc = new RefundService(new PaymentCalculationService());

  it('computes refund + status', () => {
    const r = svc.validateAndCompute({ orderTotal: '100.00', netReceived: '100.00', alreadyRefunded: '0.00', refundAmount: '30.00' }, true);
    expect(r.refundAmount.toFixed(2)).toBe('30.00');
    expect(r.newAmountRefunded.toFixed(2)).toBe('30.00');
    expect(r.newPaymentStatus).toBe('PARTIALLY_REFUNDED');
    expect(r.requiresCashOut).toBe(true); // cash refund returns physical cash
  });
  it('cash out only for cash', () => {
    const r = svc.validateAndCompute({ orderTotal: '100.00', netReceived: '100.00', alreadyRefunded: '0.00', refundAmount: '100.00' }, false);
    expect(r.requiresCashOut).toBe(false);
    expect(r.newPaymentStatus).toBe('REFUNDED');
  });
  it('rejects refund exceeding refundable', () => {
    expect(() => svc.validateAndCompute({ orderTotal: '100.00', netReceived: '100.00', alreadyRefunded: '60.00', refundAmount: '50.00' }, false)).toThrow();
  });
});
