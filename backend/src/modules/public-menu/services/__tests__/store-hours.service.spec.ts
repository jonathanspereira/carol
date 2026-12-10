import { StoreHoursService } from '../store-hours.service';

describe('StoreHoursService', () => {
  const svc = new StoreHoursService();

  it('returns closed when publicMenuEnabled is false', () => {
    const res = svc.evaluate({
      publicMenuEnabled: false,
      acceptingPublicOrders: true,
      businessHoursJson: null,
      timezone: 'America/Recife',
    });
    expect(res.isOpen).toBe(false);
    expect(res.acceptingOrders).toBe(false);
    expect(res.reason).toContain('indisponível');
  });

  it('returns open and accepting orders when no schedule is configured and flags are true', () => {
    const res = svc.evaluate({
      publicMenuEnabled: true,
      acceptingPublicOrders: true,
      businessHoursJson: null,
      timezone: 'America/Recife',
    });
    expect(res.isOpen).toBe(true);
    expect(res.acceptingOrders).toBe(true);
  });

  it('evaluates opening hours in America/Recife timezone', () => {
    // 2026-12-08 is Tuesday (day 2). 14:00 UTC = 11:00 America/Recife (-03:00)
    const now = new Date('2026-12-08T14:00:00Z');
    const schedule = [
      { day: 2, open: '08:00', close: '18:00', enabled: true },
      { day: 3, open: '09:00', close: '18:00', enabled: true },
    ];
    const openRes = svc.evaluate(
      { publicMenuEnabled: true, acceptingPublicOrders: true, businessHoursJson: schedule, timezone: 'America/Recife' },
      now,
    );
    expect(openRes.isOpen).toBe(true);
    expect(openRes.acceptingOrders).toBe(true);

    // 23:00 UTC = 20:00 America/Recife -> closed, next opening Wednesday 09:00
    const evening = new Date('2026-12-08T23:00:00Z');
    const closedRes = svc.evaluate(
      { publicMenuEnabled: true, acceptingPublicOrders: true, businessHoursJson: schedule, timezone: 'America/Recife' },
      evening,
    );
    expect(closedRes.isOpen).toBe(false);
    expect(closedRes.acceptingOrders).toBe(false);
    expect(closedRes.nextOpeningLabel).toBe('Abre amanhã às 09:00');
  });

  it('handles paused orders while store is within open hours', () => {
    const now = new Date('2026-12-08T14:00:00Z');
    const res = svc.evaluate(
      {
        publicMenuEnabled: true,
        acceptingPublicOrders: false,
        businessHoursJson: [{ day: 2, open: '08:00', close: '18:00', enabled: true }],
        timezone: 'America/Recife',
      },
      now,
    );
    expect(res.isOpen).toBe(true);
    expect(res.acceptingOrders).toBe(false);
    expect(res.reason).toContain('pausou');
  });

  it('temporary closure / holiday date closes the store', () => {
    const closed = svc.evaluate({
      publicMenuEnabled: true, acceptingPublicOrders: true, businessHoursJson: null, closedDatesJson: ['2026-12-25'], timezone: 'America/Recife',
    }, new Date('2026-12-25T15:00:00.000Z')); // Christmas afternoon local
    expect(closed.isOpen).toBe(false);
    expect(closed.acceptingOrders).toBe(false);
  });

  it('closed date matching uses store-local date', () => {
    // 2026-12-26T02:30Z = Dec 25 23:30 in America/Recife
    const closed = svc.evaluate({ publicMenuEnabled: true, acceptingPublicOrders: true, businessHoursJson: null, closedDatesJson: ['2026-12-25'], timezone: 'America/Recife' }, new Date('2026-12-26T02:30:00.000Z'));
    expect(closed.isOpen).toBe(false);
  });

  it('optional break period closes store while on break', () => {
    // Wednesday 2026-12-09 (America/Recife), 12:30 local = 15:30 UTC
    const hours = [{ day: 3, open: '08:00', close: '22:00', enabled: true, breakOpen: '12:00', breakClose: '14:00' }];
    const onBreak = svc.evaluate({ publicMenuEnabled: true, acceptingPublicOrders: true, businessHoursJson: hours, timezone: 'America/Recife' }, new Date('2026-12-09T15:30:00.000Z'));
    expect(onBreak.isOpen).toBe(false);
    const afterBreak = svc.evaluate({ publicMenuEnabled: true, acceptingPublicOrders: true, businessHoursJson: hours, timezone: 'America/Recife' }, new Date('2026-12-09T17:30:00.000Z')); // 14:30 local
    expect(afterBreak.isOpen).toBe(true);
  });
});
