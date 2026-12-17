import { describe, expect, it } from 'vitest';
import { LedgerService } from './ledger.service';
import { DatabaseService } from '../database/database.service';
function makeService(): LedgerService {
  const config = {
    get: (key: string, fallback?: string) => (key === 'DATABASE_PATH' ? ':memory:' : fallback),
  } as unknown as ConstructorParameters<typeof DatabaseService>[0];
  const db = new DatabaseService(config);
  return new LedgerService(db);
}

function seedStock(service: LedgerService) {
  service.upsertProduct({ id: 'p1', name: 'Surya', priceKaltara: 26000, priceWahau: 27000, modalPerPak: 24000 }, 'ADM');
  service.upsertSales({ id: 's1', name: 'Budi', region: 'KALTARA' }, 'ADM');
  service.addStockIn(
    { region: 'KALTARA', date: '2026-12-01', productId: 'p1', qty: 10, unit: 'slop' },
    'ADM'
  );
}

describe('LedgerService transactions', () => {
  it('rejects pickup exceeding warehouse stock', () => {
    const service = makeService();
    seedStock(service);
    expect(() =>
      service.addPickup(
        {
          noteNumber: 'NP-1',
          date: '2026-12-02',
          salesId: 's1',
          items: [{ productId: 'p1', bungkus: 101 }],
        },
        'ADM'
      )
    ).toThrow(/tidak cukup/);
  });

  it('rejects duplicate pickup note number', () => {
    const service = makeService();
    seedStock(service);
    service.addPickup(
      { noteNumber: 'NP-1', date: '2026-12-02', salesId: 's1', items: [{ productId: 'p1', slop: 1 }] },
      'ADM'
    );
    expect(() =>
      service.addPickup(
        { noteNumber: 'NP-1', date: '2026-12-02', salesId: 's1', items: [{ productId: 'p1', slop: 1 }] },
        'ADM'
      )
    ).toThrow(/sudah digunakan/);
  });

  it('blocks returns aggregated across duplicate product rows exceeding held stock', () => {
    const service = makeService();
    seedStock(service);
    service.addPickup(
      { noteNumber: 'NP-1', date: '2026-12-02', salesId: 's1', items: [{ productId: 'p1', slop: 1 }] },
      'ADM'
    );
    expect(() =>
      service.addReturn(
        {
          date: '2026-12-03',
          salesId: 's1',
          items: [
            { productId: 'p1', qty: 6, unit: 'bungkus', condition: 'baik' },
            { productId: 'p1', qty: 6, unit: 'bungkus', condition: 'rusak' },
          ],
        },
        'ADM'
      )
    ).toThrow(/melebihi sisa stok/);
  });

  it('uses pickup-time price when a later return is valued after a price change', () => {
    const service = makeService();
    seedStock(service);
    service.addPickup(
      { noteNumber: 'NP-1', date: '2026-12-02', salesId: 's1', items: [{ productId: 'p1', slop: 2 }] },
      'ADM'
    );
    service.upsertProduct({ id: 'p1', name: 'Surya', priceKaltara: 50000, priceWahau: 60000 }, 'ADM');
    service.addReturn(
      { date: '2026-12-03', salesId: 's1', items: [{ productId: 'p1', qty: 5, unit: 'bungkus', condition: 'baik' }] },
      'ADM'
    );
    const { metrics } = service.getSnapshot();
    expect(metrics.salesSummary.s1.totalTakenValue).toBe(20 * 26000);
    expect(metrics.salesSummary.s1.totalReturnedValue).toBe(5 * 26000);
    expect(metrics.salesSummary.s1.receivable).toBe(15 * 26000);
  });

  it('rejects duplicate closing for same sales and month and sold > carried', () => {
    const service = makeService();
    seedStock(service);
    service.addPickup(
      { noteNumber: 'NP-1', date: '2026-12-02', salesId: 's1', items: [{ productId: 'p1', slop: 1 }] },
      'ADM'
    );
    expect(() =>
      service.addClosing(
        { month: '2026-12', salesId: 's1', items: [{ productId: 'p1', soldPak: 11, physicalPak: 0 }] },
        'ADM'
      )
    ).toThrow(/melebihi stok dibawa/);
    service.addClosing(
      { month: '2026-12', salesId: 's1', items: [{ productId: 'p1', soldPak: 4, physicalPak: 6 }] },
      'ADM'
    );
    expect(() =>
      service.addClosing(
        { month: '2026-12', salesId: 's1', items: [{ productId: 'p1', soldPak: 4, physicalPak: 6 }] },
        'ADM'
      )
    ).toThrow(/sudah ada/);
  });

  it('void reverses stock and receivable effects', () => {
    const service = makeService();
    seedStock(service);
    const pickup = service.addPickup(
      { noteNumber: 'NP-1', date: '2026-12-02', salesId: 's1', items: [{ productId: 'p1', slop: 4 }] },
      'ADM'
    );
    expect(service.getSnapshot().metrics.warehouseStock.KALTARA.p1).toBe(60);
    service.voidDocument('pickups', pickup.id, 'wrong entry', 'ADM');
    const { metrics } = service.getSnapshot();
    expect(metrics.warehouseStock.KALTARA.p1).toBe(100);
    expect(metrics.salesSummary.s1.receivable).toBe(0);
  });

  it('archiving a product keeps historical rows and sales responsibility intact', () => {
    const service = makeService();
    seedStock(service);
    service.addPickup(
      { noteNumber: 'NP-1', date: '2026-12-02', salesId: 's1', items: [{ productId: 'p1', slop: 2 }] },
      'ADM'
    );
    service.archiveProduct('p1', 'ADM', true);
    const { snapshot, metrics } = service.getSnapshot();
    expect(snapshot.pickups[0].items[0].productName).toBe('Surya');
    expect(metrics.salesSummary.s1.totalTakenValue).toBe(20 * 26000);
  });

  it('records a daily report reducing sales-held stock', () => {
    const service = makeService();
    seedStock(service);
    service.addPickup(
      { noteNumber: 'NP-1', date: '2026-12-02', salesId: 's1', items: [{ productId: 'p1', slop: 2 }] },
      'ADM'
    );
    service.addDailyReport(
      {
        date: '2026-12-03',
        salesId: 's1',
        items: [{ productId: 'p1', soldPak: 5 }],
      },
      's1'
    );
    const { metrics } = service.getSnapshot();
    expect(metrics.salesSummary.s1.byProduct.p1.soldPak).toBe(5);
    expect(metrics.salesSummary.s1.byProduct.p1.remainingPak).toBe(15);
  });
});
