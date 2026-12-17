import { describe, expect, it } from 'vitest';
import {
  computeGudangMetrics,
  getAccountStatement,
  normalizeRegion,
  toPak,
  getProductPriceByRegion,
  uid,
} from './gudang';

const products = [
  { id: 'p1', name: 'Surya', priceKaltara: 26000, priceWahau: 27000, modalPerPak: 24000 },
  { id: 'p2', name: 'Mild', priceKaltara: 29500, priceWahau: 30500, modalPerPak: 27500 },
];
const sales = [{ id: 's1', name: 'Budi', region: 'KALTARA' }];

function base(extra = {}) {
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

describe('unit helpers', () => {
  it('converts units to packs', () => {
    expect(toPak(2, 'slop')).toBe(20);
    expect(toPak(1, 'dus')).toBe(800);
    expect(toPak(1, 'bal')).toBe(200);
    expect(toPak(3, 'bungkus')).toBe(3);
  });

  it('normalizes unknown region to KALTARA', () => {
    expect(normalizeRegion('WAHAU')).toBe('WAHAU');
    expect(normalizeRegion('')).toBe('KALTARA');
    expect(normalizeRegion(undefined)).toBe('KALTARA');
  });

  it('picks regional price', () => {
    expect(getProductPriceByRegion(products[0], 'WAHAU')).toBe(27000);
    expect(getProductPriceByRegion(products[0], 'KALTARA')).toBe(26000);
  });

  it('generates unique ids', () => {
    const ids = new Set(Array.from({ length: 100 }, () => uid('x')));
    expect(ids.size).toBe(100);
  });
});

describe('warehouse stock', () => {
  it('computes stock in - pickups + good returns, damaged separated', () => {
    const data = base({
      stockIn: [
        { id: 'i1', region: 'KALTARA', productId: 'p1', totalPak: 100 },
        { id: 'i2', region: 'WAHAU', productId: 'p1', totalPak: 50 },
      ],
      pickups: [
        {
          id: 'np1',
          region: 'KALTARA',
          salesId: 's1',
          status: 'active',
          items: [{ productId: 'p1', totalPak: 30, subtotal: 30 * 26000 }],
        },
      ],
      returns: [
        {
          id: 'r1',
          region: 'KALTARA',
          salesId: 's1',
          status: 'active',
          items: [
            { productId: 'p1', totalPak: 5, condition: 'baik', unitPrice: 26000 },
            { productId: 'p1', totalPak: 2, condition: 'rusak', unitPrice: 26000 },
          ],
        },
      ],
    });
    const m = computeGudangMetrics(data);
    expect(m.warehouseStock.KALTARA.p1).toBe(75);
    expect(m.damagedStock.KALTARA.p1).toBe(2);
    expect(m.warehouseStock.WAHAU.p1).toBe(50);
  });

  it('ignores voided documents', () => {
    const data = base({
      stockIn: [{ id: 'i1', region: 'KALTARA', productId: 'p1', totalPak: 100 }],
      pickups: [
        {
          id: 'np1',
          region: 'KALTARA',
          salesId: 's1',
          status: 'void',
          items: [{ productId: 'p1', totalPak: 30, subtotal: 780000 }],
        },
      ],
    });
    const m = computeGudangMetrics(data);
    expect(m.warehouseStock.KALTARA.p1).toBe(100);
    expect(m.salesSummary.s1.totalTakenValue).toBe(0);
  });
});

describe('sales responsibility and receivable', () => {
  it('uses pickup-time unit price for returns and closings after price change', () => {
    const data = base({
      pickups: [
        {
          id: 'np1',
          region: 'KALTARA',
          salesId: 's1',
          status: 'active',
          items: [{ productId: 'p1', totalPak: 20, subtotal: 20 * 26000 }],
        },
      ],
      returns: [
        {
          id: 'r1',
          region: 'KALTARA',
          salesId: 's1',
          status: 'active',
          items: [{ productId: 'p1', totalPak: 4, condition: 'baik', unitPrice: 26000 }],
        },
      ],
      closings: [
        {
          id: 'c1',
          month: '2026-12',
          salesId: 's1',
          status: 'active',
          items: [{ productId: 'p1', soldPak: 6, unitPrice: 26000 }],
        },
      ],
      products: [{ ...products[0], priceKaltara: 99999 }],
    });
    const m = computeGudangMetrics(data);
    const s = m.salesSummary.s1;
    expect(s.totalTakenValue).toBe(520000);
    expect(s.totalReturnedValue).toBe(104000);
    expect(s.totalSoldValue).toBe(156000);
    expect(s.remainingPak).toBe(10);
    expect(s.receivable).toBe(416000);
  });

  it('receivable subtracts payments and stays non-negative floor', () => {
    const data = base({
      pickups: [
        {
          id: 'np1',
          region: 'KALTARA',
          salesId: 's1',
          status: 'active',
          items: [{ productId: 'p1', totalPak: 10, subtotal: 260000 }],
        },
      ],
      payments: [
        { id: 'pay1', salesId: 's1', status: 'active', type: 'cash', amount: 100000 },
        { id: 'pay2', salesId: 's1', status: 'active', type: 'cicilan', amount: 60000 },
      ],
    });
    const m = computeGudangMetrics(data);
    expect(m.salesSummary.s1.receivable).toBe(100000);
    expect(getAccountStatement(m, 's1').receivable).toBe(100000);
  });

  it('excludes daily reports for months already closed', () => {
    const data = base({
      pickups: [
        {
          id: 'np1',
          region: 'KALTARA',
          salesId: 's1',
          status: 'active',
          items: [{ productId: 'p1', totalPak: 20, subtotal: 520000 }],
        },
      ],
      closings: [
        {
          id: 'c1',
          month: '2026-12',
          salesId: 's1',
          status: 'active',
          items: [{ productId: 'p1', soldPak: 5, unitPrice: 26000 }],
        },
      ],
      dailyReports: [
        {
          id: 'd1',
          date: '2026-12-10',
          salesId: 's1',
          status: 'active',
          items: [{ productId: 'p1', soldPak: 4, unitPrice: 26000 }],
        },
        {
          id: 'd2',
          date: '2027-01-05',
          salesId: 's1',
          status: 'active',
          items: [{ productId: 'p1', soldPak: 2, unitPrice: 26000 }],
        },
      ],
    });
    const m = computeGudangMetrics(data);
    // 5 from closing (Dec), 4 from Dec daily report suppressed, 2 from Jan report
    expect(m.salesSummary.s1.byProduct.p1.soldPak).toBe(7);
  });

  it('does not crash when sales was deleted after transactions', () => {
    const data = base({
      sales: [],
      pickups: [
        {
          id: 'np1',
          region: 'KALTARA',
          salesId: 'ghost',
          status: 'active',
          items: [{ productId: 'p1', totalPak: 5, subtotal: 130000 }],
        },
      ],
    });
    expect(() => computeGudangMetrics(data)).not.toThrow();
  });
});
