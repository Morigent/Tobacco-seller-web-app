import { describe, expect, it } from 'vitest';
import { computeLedgerMetrics, type LedgerSnapshot } from './ledger-calc';

const products = [
  { id: 'p1', name: 'Surya', priceKaltara: 26000, priceWahau: 27000, modalPerPak: 24000, active: true },
];
const sales = [
  { id: 's1', name: 'Budi', region: 'KALTARA' as const, active: true },
  { id: 's2', name: 'Agus', region: 'WAHAU' as const, active: true },
];

function snapshot(extra: Partial<LedgerSnapshot> = {}): LedgerSnapshot {
  return {
    products,
    sales,
    stockIn: [],
    pickups: [],
    returns: [],
    payments: [],
    closings: [],
    dailyReports: [],
    ...extra,
  };
}

describe('computeLedgerMetrics', () => {
  it('tracks stock and separated damaged stock', () => {
    const data = snapshot({
      stockIn: [
        {
          id: 'i1',
          region: 'KALTARA',
          date: '2026-12-01',
          productId: 'p1',
          qty: 10,
          unit: 'slop',
          totalPak: 100,
          modalPerPak: 24000,
          note: '',
          status: 'active',
          createdAt: '',
        },
      ],
      pickups: [
        {
          id: 'np1',
          noteNumber: 'NP-1',
          date: '2026-12-02',
          salesId: 's1',
          region: 'KALTARA',
          totalValue: 30 * 26000,
          status: 'active',
          createdAt: '',
          items: [
            {
              id: 'pi1',
              productId: 'p1',
              dus: 0,
              bal: 0,
              slop: 3,
              bungkus: 0,
              totalPak: 30,
              unitPrice: 26000,
              subtotal: 30 * 26000,
            },
          ],
        },
      ],
      returns: [
        {
          id: 'r1',
          date: '2026-12-03',
          salesId: 's1',
          region: 'KALTARA',
          originNoteNumber: 'NP-1',
          note: '',
          status: 'active',
          createdAt: '',
          items: [
            { id: 'ri1', productId: 'p1', qty: 1, unit: 'slop', totalPak: 10, condition: 'baik', unitPrice: 26000 },
            { id: 'ri2', productId: 'p1', qty: 2, unit: 'bungkus', totalPak: 2, condition: 'rusak', unitPrice: 26000 },
          ],
        },
      ],
    });
    const m = computeLedgerMetrics(data);
    expect(m.warehouseStock.KALTARA.p1).toBe(80);
    expect(m.damagedStock.KALTARA.p1).toBe(2);
    expect(m.salesSummary.s1.remainingPak).toBe(18);
    expect(m.salesSummary.s1.totalReturnedValue).toBe(12 * 26000);
  });

  it('values returns at pickup-time price even after master price changes', () => {
    const data = snapshot({
      products: [{ ...products[0], priceKaltara: 99999 }],
      pickups: [
        {
          id: 'np1',
          noteNumber: 'NP-1',
          date: '2026-12-02',
          salesId: 's1',
          region: 'KALTARA',
          totalValue: 20 * 26000,
          status: 'active',
          createdAt: '',
          items: [
            { id: 'pi1', productId: 'p1', dus: 0, bal: 0, slop: 2, bungkus: 0, totalPak: 20, unitPrice: 26000, subtotal: 520000 },
          ],
        },
      ],
      returns: [
        {
          id: 'r1',
          date: '2026-12-03',
          salesId: 's1',
          region: 'KALTARA',
          originNoteNumber: '',
          note: '',
          status: 'active',
          createdAt: '',
          items: [{ id: 'ri1', productId: 'p1', qty: 5, unit: 'bungkus', totalPak: 5, condition: 'baik', unitPrice: 26000 }],
        },
      ],
    });

    const m = computeLedgerMetrics(data);
    expect(m.salesSummary.s1.totalReturnedValue).toBe(5 * 26000);
    expect(m.salesSummary.s1.receivable).toBe(15 * 26000);
  });

  it('excludes voided pickups from stock and receivable', () => {
    const data = snapshot({
      stockIn: [
        {
          id: 'i1',
          region: 'KALTARA',
          date: '2026-12-01',
          productId: 'p1',
          qty: 5,
          unit: 'slop',
          totalPak: 50,
          modalPerPak: 24000,
          note: '',
          status: 'active',
          createdAt: '',
        },
      ],
      pickups: [
        {
          id: 'np1',
          noteNumber: 'NP-1',
          date: '2026-12-02',
          salesId: 's1',
          region: 'KALTARA',
          totalValue: 520000,
          status: 'void',
          createdAt: '',
          items: [
            { id: 'pi1', productId: 'p1', dus: 0, bal: 0, slop: 2, bungkus: 0, totalPak: 20, unitPrice: 26000, subtotal: 520000 },
          ],
        },
      ],
    });
    const m = computeLedgerMetrics(data);
    expect(m.warehouseStock.KALTARA.p1).toBe(50);
    expect(m.salesSummary.s1.totalTakenValue).toBe(0);
  });

  it('suppresses daily reports for a closed month', () => {
    const data = snapshot({
      pickups: [
        {
          id: 'np1',
          noteNumber: 'NP-1',
          date: '2026-12-02',
          salesId: 's1',
          region: 'KALTARA',
          totalValue: 20 * 26000,
          status: 'active',
          createdAt: '',
          items: [
            { id: 'pi1', productId: 'p1', dus: 0, bal: 0, slop: 2, bungkus: 0, totalPak: 20, unitPrice: 26000, subtotal: 520000 },
          ],
        },
      ],
      closings: [
        {
          id: 'c1',
          month: '2026-12',
          salesId: 's1',
          region: 'KALTARA',
          totalSoldValue: 5 * 26000,
          status: 'active',
          createdAt: '',
          items: [
            { id: 'ci1', productId: 'p1', carriedPak: 20, soldPak: 5, theoreticalPak: 15, physicalPak: 15, variancePak: 0, unitPrice: 26000, soldValue: 5 * 26000 },
          ],
        },
      ],
      dailyReports: [
        {
          id: 'd1',
          date: '2026-12-10',
          salesId: 's1',
          region: 'KALTARA',
          totalSoldValue: 4 * 26000,
          note: '',
          status: 'active',
          createdAt: '',
          items: [{ id: 'di1', productId: 'p1', soldPak: 4, unitPrice: 26000, soldValue: 4 * 26000 }],
        },
      ],
    });
    const m = computeLedgerMetrics(data);
    expect(m.salesSummary.s1.byProduct.p1.soldPak).toBe(5);
  });
});
