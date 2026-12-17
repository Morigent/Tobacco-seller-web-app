export const REGIONS = ['KALTARA', 'WAHAU'] as const;
export type Region = (typeof REGIONS)[number];

export const UNIT_FACTORS: Record<string, number> = {
  bungkus: 1,
  slop: 10,
  bal: 200,
  dus: 800,
};

export function toPak(qty: unknown, unit: string): number {
  const factor = UNIT_FACTORS[unit] || 1;
  return Math.max(0, Math.floor(Number(qty) || 0)) * factor;
}

export function normalizeRegion(region: unknown): Region {
  return region === 'WAHAU' ? 'WAHAU' : 'KALTARA';
}

export function getProductPriceByRegion(
  product: { priceKaltara?: number; priceWahau?: number } | undefined,
  region: Region
): number {
  if (!product) return 0;
  return region === 'WAHAU' ? Number(product.priceWahau) || 0 : Number(product.priceKaltara) || 0;
}

export interface ProductRow {
  id: string;
  name: string;
  priceKaltara: number;
  priceWahau: number;
  modalPerPak: number;
  active: boolean;
}

export interface SalesRow {
  id: string;
  name: string;
  region: Region;
  userId?: string | null;
  active: boolean;
}

export interface StockInRow {
  id: string;
  region: Region;
  date: string;
  productId: string;
  qty: number;
  unit: string;
  totalPak: number;
  modalPerPak: number;
  note: string;
  status: string;
  createdAt: string;
}

export interface PickupItemRow {
  id: string;
  pickupId?: string;
  productId: string;
  dus: number;
  bal: number;
  slop: number;
  bungkus: number;
  totalPak: number;
  unitPrice: number;
  subtotal: number;
  productName?: string;
}

export interface PickupRow {
  id: string;
  noteNumber: string;
  date: string;
  salesId: string;
  region: Region;
  totalValue: number;
  status: string;
  createdAt: string;
  items: PickupItemRow[];
}

export interface ReturnItemRow {
  id: string;
  returnId?: string;
  productId: string;
  qty: number;
  unit: string;
  totalPak: number;
  condition: 'baik' | 'rusak';
  unitPrice: number;
  productName?: string;
}

export interface ReturnRow {
  id: string;
  date: string;
  salesId: string;
  region: Region;
  originNoteNumber: string;
  note: string;
  status: string;
  createdAt: string;
  items: ReturnItemRow[];
}

export interface PaymentRow {
  id: string;
  date: string;
  salesId: string;
  region: Region;
  type: 'cash' | 'cicilan';
  amount: number;
  refNumber: string;
  customerName: string;
  note: string;
  attachmentId?: string | null;
  attachmentName?: string | null;
  attachmentType?: string | null;
  attachmentSize?: number | null;
  status: string;
  createdAt: string;
}

export interface ClosingItemRow {
  id: string;
  closingId?: string;
  productId: string;
  carriedPak: number;
  soldPak: number;
  theoreticalPak: number;
  physicalPak: number;
  variancePak: number;
  unitPrice: number;
  soldValue: number;
  productName?: string;
}

export interface ClosingRow {
  id: string;
  month: string;
  salesId: string;
  region: Region;
  totalSoldValue: number;
  status: string;
  createdAt: string;
  items: ClosingItemRow[];
}

export interface DailyReportItemRow {
  id: string;
  reportId?: string;
  productId: string;
  soldPak: number;
  unitPrice: number;
  soldValue: number;
  productName?: string;
}

export interface DailyReportRow {
  id: string;
  date: string;
  salesId: string;
  region: Region;
  totalSoldValue: number;
  note: string;
  status?: string;
  createdAt: string;
  items: DailyReportItemRow[];
}

export interface LedgerSnapshot {
  products: ProductRow[];
  sales: SalesRow[];
  stockIn: StockInRow[];
  pickups: PickupRow[];
  returns: ReturnRow[];
  payments: PaymentRow[];
  closings: ClosingRow[];
  dailyReports: DailyReportRow[];
}

export interface ProductSummary {
  productId: string;
  takenPak: number;
  takenValue: number;
  returnedGoodPak: number;
  returnedDamagedPak: number;
  returnedValue: number;
  soldPak: number;
  soldValue: number;
  remainingPak: number;
  remainingValue: number;
  unitPrice: number;
}

export interface SalesSummary {
  salesId: string;
  name: string;
  region: Region;
  byProduct: Record<string, ProductSummary>;
  totalTakenValue: number;
  totalReturnedValue: number;
  totalPaid: number;
  totalCashPaid: number;
  totalCicilanPaid: number;
  totalSoldValue: number;
  remainingPak: number;
  carriedValue: number;
  receivable: number;
}

export interface LedgerMetrics {
  warehouseStock: Record<Region, Record<string, number>>;
  damagedStock: Record<Region, Record<string, number>>;
  salesSummary: Record<string, SalesSummary>;
  dailyReportTotals: Array<{
    reportId: string;
    salesId: string;
    region: Region;
    date: string;
    totalSoldValue: number;
  }>;
}

function blankSummary(sales: SalesRow, products: ProductRow[], region: Region): SalesSummary {
  const byProduct: Record<string, ProductSummary> = {};
  products.forEach((p) => {
    byProduct[p.id] = {
      productId: p.id,
      takenPak: 0,
      takenValue: 0,
      returnedGoodPak: 0,
      returnedDamagedPak: 0,
      returnedValue: 0,
      soldPak: 0,
      soldValue: 0,
      remainingPak: 0,
      remainingValue: 0,
      unitPrice: getProductPriceByRegion(p, region),
    };
  });
  return {
    salesId: sales.id,
    name: sales.name,
    region,
    byProduct,
    totalTakenValue: 0,
    totalReturnedValue: 0,
    totalPaid: 0,
    totalCashPaid: 0,
    totalCicilanPaid: 0,
    totalSoldValue: 0,
    remainingPak: 0,
    carriedValue: 0,
    receivable: 0,
  };
}

function applyLine(
  summary: SalesSummary,
  productId: string,
  qty: number,
  value: number,
  kind: 'taken' | 'returnGood' | 'returnDamaged' | 'sold'
) {
  const bp = summary.byProduct[productId];
  if (bp) {
    if (kind === 'taken') {
      bp.takenPak += qty;
      bp.takenValue += value;
    } else if (kind === 'returnGood') {
      bp.returnedGoodPak += qty;
      bp.returnedValue += value;
    } else if (kind === 'returnDamaged') {
      bp.returnedDamagedPak += qty;
      bp.returnedValue += value;
    } else {
      bp.soldPak += qty;
      bp.soldValue += value;
    }
  }
  if (kind === 'taken') summary.totalTakenValue += value;
  else if (kind === 'sold') summary.totalSoldValue += value;
  else summary.totalReturnedValue += value;
}

/**
 * Single source of truth for stock, sales responsibility, and receivable.
 * Voided documents are excluded. All historical values come from snapshot
 * unit prices stored on transaction lines.
 */
export function computeLedgerMetrics(data: LedgerSnapshot): LedgerMetrics {
  const warehouseStock: Record<Region, Record<string, number>> = { KALTARA: {}, WAHAU: {} };
  const damagedStock: Record<Region, Record<string, number>> = { KALTARA: {}, WAHAU: {} };
  data.products.forEach((p) => {
    warehouseStock.KALTARA[p.id] = 0;
    warehouseStock.WAHAU[p.id] = 0;
    damagedStock.KALTARA[p.id] = 0;
    damagedStock.WAHAU[p.id] = 0;
  });

  const bump = (bucket: Record<string, number>, productId: string, delta: number) => {
    bucket[productId] = (bucket[productId] || 0) + delta;
  };

  data.stockIn.forEach((entry) => {
    if (entry.status === 'void') return;
    const reg = normalizeRegion(entry.region);
    bump(warehouseStock[reg], entry.productId, Number(entry.totalPak) || 0);
  });

  data.pickups.forEach((pickup) => {
    if (pickup.status === 'void') return;
    const reg = normalizeRegion(pickup.region);
    pickup.items.forEach((item) => {
      bump(warehouseStock[reg], item.productId, -(Number(item.totalPak) || 0));
    });
  });

  data.returns.forEach((ret) => {
    if (ret.status === 'void') return;
    const reg = normalizeRegion(ret.region);
    ret.items.forEach((item) => {
      const pak = Number(item.totalPak) || 0;
      if (item.condition === 'rusak') bump(damagedStock[reg], item.productId, pak);
      else bump(warehouseStock[reg], item.productId, pak);
    });
  });

  const salesSummary: Record<string, SalesSummary> = {};
  data.sales.forEach((s) => {
    if (!s.active) return;
    salesSummary[s.id] = blankSummary(s, data.products, normalizeRegion(s.region));
  });

  data.pickups.forEach((pickup) => {
    if (pickup.status === 'void') return;
    const s = salesSummary[pickup.salesId];
    if (!s) return;
    pickup.items.forEach((item) => {
      applyLine(s, item.productId, Number(item.totalPak) || 0, Number(item.subtotal) || 0, 'taken');
    });
  });

  data.returns.forEach((ret) => {
    if (ret.status === 'void') return;
    const s = salesSummary[ret.salesId];
    if (!s) return;
    ret.items.forEach((item) => {
      const pak = Number(item.totalPak) || 0;
      const prod = data.products.find((p) => p.id === item.productId);
      const unitPrice = Number(item.unitPrice) || getProductPriceByRegion(prod, s.region);
      applyLine(s, item.productId, pak, pak * unitPrice, item.condition === 'rusak' ? 'returnDamaged' : 'returnGood');
    });
  });

  const closedMonthsBySales: Record<string, Set<string>> = {};
  data.closings.forEach((closing) => {
    if (closing.status === 'void') return;
    const s = salesSummary[closing.salesId];
    if (!s) return;
    if (!closedMonthsBySales[closing.salesId]) closedMonthsBySales[closing.salesId] = new Set();
    closedMonthsBySales[closing.salesId].add(closing.month);
    closing.items.forEach((item) => {
      const sold = Math.max(0, Number(item.soldPak) || 0);
      const prod = data.products.find((p) => p.id === item.productId);
      const unitPrice = Number(item.unitPrice) || getProductPriceByRegion(prod, s.region);
      applyLine(s, item.productId, sold, sold * unitPrice, 'sold');
    });
  });

  const dailyReportTotals: LedgerMetrics['dailyReportTotals'] = [];
  data.dailyReports.forEach((report) => {
    if (report.status === 'void') return;
    const s = salesSummary[report.salesId];
    if (!s) return;
    const month = (report.date || '').slice(0, 7);
    const closed = closedMonthsBySales[report.salesId];
    if (closed && closed.has(month)) return;
    let reportValue = 0;
    report.items.forEach((item) => {
      const sold = Math.max(0, Number(item.soldPak) || 0);
      const prod = data.products.find((p) => p.id === item.productId);
      const unitPrice = Number(item.unitPrice) || getProductPriceByRegion(prod, s.region);
      const value = sold * unitPrice;
      reportValue += value;
      applyLine(s, item.productId, sold, value, 'sold');
    });
    dailyReportTotals.push({
      reportId: report.id,
      salesId: report.salesId,
      region: s.region,
      date: report.date,
      totalSoldValue: reportValue,
    });
  });

  data.payments.forEach((pay) => {
    if (pay.status === 'void') return;
    const s = salesSummary[pay.salesId];
    if (!s) return;
    const amt = Number(pay.amount) || 0;
    s.totalPaid += amt;
    if (pay.type === 'cicilan') s.totalCicilanPaid += amt;
    else s.totalCashPaid += amt;
  });

  Object.values(salesSummary).forEach((s) => {
    let remPak = 0;
    let remVal = 0;
    Object.values(s.byProduct).forEach((bp) => {
      const returnedTotal = bp.returnedGoodPak + bp.returnedDamagedPak;
      bp.remainingPak = Math.max(0, bp.takenPak - returnedTotal - bp.soldPak);
      bp.remainingValue = Math.max(0, bp.takenValue - bp.returnedValue - bp.soldValue);
      if (bp.remainingPak > 0) bp.unitPrice = bp.remainingValue / bp.remainingPak;
      remPak += bp.remainingPak;
      remVal += bp.remainingValue;
    });
    s.remainingPak = remPak;
    s.carriedValue = remVal;
    s.receivable = Math.max(0, s.totalTakenValue - s.totalReturnedValue - s.totalPaid);
  });

  return { warehouseStock, damagedStock, salesSummary, dailyReportTotals };
}

/**
 * Pickup-time weighted unit price for a product held by a sales. Returns and
 * closings use this instead of today's master price.
 */
export function getHeldUnitPrice(
  data: LedgerSnapshot,
  salesSummary: Record<string, SalesSummary>,
  salesId: string,
  productId: string
): number {
  const s = salesSummary[salesId];
  const bp = s?.byProduct[productId];
  if (bp && bp.takenPak > 0 && bp.takenValue > 0) {
    return bp.takenValue / bp.takenPak;
  }
  const prod = data.products.find((p) => p.id === productId);
  return getProductPriceByRegion(prod, s?.region || 'KALTARA');
}
