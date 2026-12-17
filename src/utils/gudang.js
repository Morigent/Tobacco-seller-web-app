export const REGIONS = ['KALTARA', 'WAHAU'];

export const UNIT_FACTORS = {
  bungkus: 1,
  slop: 10,
  bal: 200,
  dus: 800,
};

export const UNIT_OPTIONS = [
  { value: 'bungkus', label: 'Bungkus (1 pak)', factor: 1 },
  { value: 'slop', label: 'Slop (10 bungkus)', factor: 10 },
  { value: 'bal', label: 'Bal (200 bungkus)', factor: 200 },
  { value: 'dus', label: 'Dus (800 bungkus)', factor: 800 },
];

export function toPak(qty, unit) {
  const factor = UNIT_FACTORS[unit] || 1;
  return Math.max(0, Math.floor(Number(qty) || 0)) * factor;
}

export function breakdownPak(totalPak) {
  let rem = Math.max(0, Math.floor(Number(totalPak) || 0));
  const dus = Math.floor(rem / 800);
  rem %= 800;
  const bal = Math.floor(rem / 200);
  rem %= 200;
  const slop = Math.floor(rem / 10);
  const bungkus = rem % 10;
  return { dus, bal, slop, bungkus };
}

export function formatPakBreakdown(totalPak) {
  const { dus, bal, slop, bungkus } = breakdownPak(totalPak);
  const parts = [];
  if (dus > 0) parts.push(`${dus} dus`);
  if (bal > 0) parts.push(`${bal} bal`);
  if (slop > 0) parts.push(`${slop} slop`);
  if (bungkus > 0 || parts.length === 0) parts.push(`${bungkus} bks`);
  return parts.join(', ');
}

export function formatRpCompact(amount) {
  const num = Math.round(Number(amount) || 0);
  return 'Rp' + num.toLocaleString('id-ID');
}

export function getTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getProductPriceByRegion(product, region) {
  if (!product) return 0;
  return region === 'WAHAU'
    ? Number(product.priceWahau) || 0
    : Number(product.priceKaltara) || 0;
}

export function normalizeRegion(region) {
  return region === 'WAHAU' ? 'WAHAU' : 'KALTARA';
}

export function computeGudangMetrics(data) {
  const products = data.products || [];
  const salesList = data.sales || [];
  const stockIn = data.stockIn || [];
  const pickups = data.pickups || [];
  const returns = data.returns || [];
  const payments = data.payments || [];
  const closings = data.closings || [];

  const warehouseStock = { KALTARA: {}, WAHAU: {} };
  const damagedStock = { KALTARA: {}, WAHAU: {} };

  products.forEach((p) => {
    warehouseStock.KALTARA[p.id] = 0;
    warehouseStock.WAHAU[p.id] = 0;
    damagedStock.KALTARA[p.id] = 0;
    damagedStock.WAHAU[p.id] = 0;
  });

  stockIn.forEach((entry) => {
    const reg = normalizeRegion(entry.region);
    if (warehouseStock[reg][entry.productId] === undefined) {
      warehouseStock[reg][entry.productId] = 0;
    }
    warehouseStock[reg][entry.productId] += Number(entry.totalPak) || 0;
  });

  pickups.forEach((pickup) => {
    const reg = normalizeRegion(pickup.region);
    (pickup.items || []).forEach((item) => {
      if (warehouseStock[reg][item.productId] === undefined) {
        warehouseStock[reg][item.productId] = 0;
      }
      warehouseStock[reg][item.productId] -= Number(item.totalPak) || 0;
    });
  });

  returns.forEach((ret) => {
    const reg = normalizeRegion(ret.region);
    (ret.items || []).forEach((item) => {
      if (item.condition === 'rusak') {
        if (damagedStock[reg][item.productId] === undefined) {
          damagedStock[reg][item.productId] = 0;
        }
        damagedStock[reg][item.productId] += Number(item.totalPak) || 0;
      } else {
        if (warehouseStock[reg][item.productId] === undefined) {
          warehouseStock[reg][item.productId] = 0;
        }
        warehouseStock[reg][item.productId] += Number(item.totalPak) || 0;
      }
    });
  });

  const salesSummary = {};
  salesList.forEach((s) => {
    const reg = normalizeRegion(s.region);
    const byProduct = {};
    products.forEach((p) => {
      byProduct[p.id] = {
        productId: p.id,
        takenPak: 0,
        returnedGoodPak: 0,
        returnedDamagedPak: 0,
        soldPak: 0,
        remainingPak: 0,
        unitPrice: getProductPriceByRegion(p, reg),
      };
    });
    salesSummary[s.id] = {
      salesId: s.id,
      name: s.name,
      region: reg,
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
  });

  pickups.forEach((pickup) => {
    const s = salesSummary[pickup.salesId];
    if (!s) return;
    (pickup.items || []).forEach((item) => {
      const pak = Number(item.totalPak) || 0;
      const subtotal = Number(item.subtotal) || 0;
      if (s.byProduct[item.productId]) {
        s.byProduct[item.productId].takenPak += pak;
      }
      s.totalTakenValue += subtotal;
    });
  });

  returns.forEach((ret) => {
    const s = salesSummary[ret.salesId];
    if (!s) return;
    (ret.items || []).forEach((item) => {
      const pak = Number(item.totalPak) || 0;
      const prod = products.find((p) => p.id === item.productId);
      const unitPrice = getProductPriceByRegion(prod, s.region);
      if (s.byProduct[item.productId]) {
        if (item.condition === 'rusak') {
          s.byProduct[item.productId].returnedDamagedPak += pak;
        } else {
          s.byProduct[item.productId].returnedGoodPak += pak;
        }
      }
      s.totalReturnedValue += pak * unitPrice;
    });
  });

  closings.forEach((closing) => {
    const s = salesSummary[closing.salesId];
    if (!s) return;
    (closing.items || []).forEach((item) => {
      const sold = Number(item.soldPak) || 0;
      if (s.byProduct[item.productId]) {
        s.byProduct[item.productId].soldPak += sold;
      }
      s.totalSoldValue += Number(item.soldValue) || 0;
    });
  });

  payments.forEach((pay) => {
    const s = salesSummary[pay.salesId];
    if (!s) return;
    const amt = Number(pay.amount) || 0;
    s.totalPaid += amt;
    if (pay.type === 'cicilan') {
      s.totalCicilanPaid += amt;
    } else {
      s.totalCashPaid += amt;
    }
  });

  Object.values(salesSummary).forEach((s) => {
    let remPak = 0;
    let carriedVal = 0;
    Object.values(s.byProduct).forEach((bp) => {
      const returnedTotal = bp.returnedGoodPak + bp.returnedDamagedPak;
      bp.remainingPak = Math.max(0, bp.takenPak - returnedTotal - bp.soldPak);
      remPak += bp.remainingPak;
      carriedVal += bp.remainingPak * bp.unitPrice;
    });
    s.remainingPak = remPak;
    s.carriedValue = carriedVal;
    s.receivable = Math.max(0, s.totalTakenValue - s.totalReturnedValue - s.totalPaid);
  });

  return { warehouseStock, damagedStock, salesSummary };
}
