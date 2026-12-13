import { PaymentCalculationService } from '../payment-calculation.service';

describe('PaymentCalculationService', () => {
  const svc = new PaymentCalculationService();

  // Acceptance #4: partial payment does not mark fully paid
  it('partial payment => PARTIALLY_PAID', () => {
    expect(svc.computeStatus('100.00', '40.00')).toBe('PARTIALLY_PAID');
  });
  // Acceptance #5: multiple payment methods settle one order
  it('multiple payments summing to total => PAID', () => {
    const received = svc.netReceived([{ amount: '30.00' }, { amount: '50.00' }, { amount: '20.00' }]);
    expect(svc.computeStatus('100.00', received)).toBe('PAID');
  });
  it('card fee does not leave an order balance when the customer paid the gross total', () => {
    const payments = [{ amount: '100.00', feeAmount: '3.00' }];
    const grossPaid = svc.grossPaid(payments);
    expect(grossPaid.toFixed(2)).toBe('100.00');
    expect(svc.computeStatus('100.00', grossPaid)).toBe('PAID');
    expect(svc.netReceived(payments).toFixed(2)).toBe('97.00');
  });
  it('refunds => PARTIALLY_REFUNDED / REFUNDED', () => {
    expect(svc.computeStatus('100.00', '100.00', '30.00')).toBe('PARTIALLY_REFUNDED');
    expect(svc.computeStatus('100.00', '100.00', '100.00')).toBe('REFUNDED');
  });
  it('amount remaining never negative', () => {
    expect(svc.amountRemaining('100.00', '120.00').toFixed(2)).toBe('0.00');
  });
  it('rejects payment exceeding remaining', () => {
    expect(() => svc.assertPaymentAllowed('100.00', '90.00', '20.00')).toThrow();
    expect(() => svc.assertPaymentAllowed('100.00', '90.00', '10.00')).not.toThrow();
  });
});
