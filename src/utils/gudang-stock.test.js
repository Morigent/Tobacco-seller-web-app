import { describe, expect, it } from 'vitest';
import { computeGudangMetrics } from './gudang';

const products = [
  { id: 'p1', name: 'Surya', priceKaltara: 26000, priceWahau: 27000, modalPerPak: 24000 },
];
const sales = [{ id: 's1', name: 'Budi', region: 'KALTARA' }];
const base = {
  products,
  sales,
  stockIn: [],
  pickups: [],
  returns: [],
  payments: [],
  closings: [],
  dailyReports: [],
};

describe('remaining stock and daily reports', () => {
  it('accumulates total remaining pak across products', () => {
    const data = {
      ...base,
      pickups: [
        {
          id: 'np1',
          region: 'KALTARA',
          salesId: 's1',
          status: 'active',
          items: [{ productId: 'p1', totalPak: 20, subtotal: 520000 }],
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
      productClosings: [],
      closings: [
        {
          id: 'c1',
          month: '2026-12',
          salesId: 's1',
          status: 'active',
          items: [{ productId: 'p1', soldPak: 6, unitPrice: 26000 }],
        },
      ],
    };
    const m = computeGudangMetrics(data);
    expect(m.salesSummary.s1.remainingPak).toBe(10);
    expect(m.salesSummary.s1.carriedValue).toBe(260000);
  });

  it('counts daily reports outside closed months only', () => {
    const data = {
      ...base,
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
          items: [{ productId: 'p1', soldPak: 3, unitPrice: 26000 }],
        },
      ],
      dailyReports: [
        {
          id: 'dr1',
          date: '2026-12-15',
          salesId: 's1',
          status: 'active',
          items: [{ productId: 'p1', soldPak: 2, unitPrice: 26000 }],
        },
        {
          id: 'dr2',
          date: '2027-01-10',
          salesId: 's1',
          status: 'active',
          items: [{ productId: 'p1', soldPak: 4, unitPrice: 26000 }],
        },
      ],
    };
    const m = computeGudangMetrics(data);
    expect(m.salesSummary.s1.byProduct.p1.soldPak).toBe(7);
    expect(m.salesSummary.s1.remainingPak).toBe(13);
  });
});
