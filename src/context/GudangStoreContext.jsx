import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { readStore, writeStore } from '../utils/format';
import {
  computeGudangMetrics,
  getCurrentMonthISO,
  getProductPriceByRegion,
  normalizeRegion,
} from '../utils/gudang';

const STORAGE_KEY = 'sentosa_gudang_v1';

export const DEFAULT_GUDANG_DATA = {
  appTitle: 'Laporan Gudang',
  products: [
    {
      id: 'prod-surya-12',
      name: 'Surya 12 (16 Batang)',
      priceKaltara: 26000,
      priceWahau: 27000,
      modalPerPak: 24000,
    },
    {
      id: 'prod-mild-16',
      name: 'Sampoerna Mild 16',
      priceKaltara: 29500,
      priceWahau: 30500,
      modalPerPak: 27500,
    },
    {
      id: 'prod-super-12',
      name: 'Djarum Super 12',
      priceKaltara: 24500,
      priceWahau: 25500,
      modalPerPak: 22800,
    },
    {
      id: 'prod-gg-filter',
      name: 'Gudang Garam Filter',
      priceKaltara: 25000,
      priceWahau: 26000,
      modalPerPak: 23200,
    },
    {
      id: 'prod-la-bold',
      name: 'LA Bold 20',
      priceKaltara: 28500,
      priceWahau: 29500,
      modalPerPak: 26500,
    },
  ],
  sales: [
    { id: 'SLS-014', name: 'Budi Santoso', region: 'KALTARA' },
    { id: 'SLS-018', name: 'Agus Pratama', region: 'KALTARA' },
    { id: 'SLS-021', name: 'Dedi Kurniawan', region: 'WAHAU' },
    { id: 'SLS-024', name: 'Rizky Ramadhan', region: 'WAHAU' },
  ],
  stockIn: [],
  pickups: [],
  returns: [],
  payments: [],
  closings: [],
};

const GudangStoreContext = createContext(null);

function sanitizeLoadedData(raw) {
  if (!raw || typeof raw !== 'object') return DEFAULT_GUDANG_DATA;
  return {
    appTitle: typeof raw.appTitle === 'string' && raw.appTitle.trim() ? raw.appTitle : 'Laporan Gudang',
    products: Array.isArray(raw.products) ? raw.products : DEFAULT_GUDANG_DATA.products,
    sales: Array.isArray(raw.sales)
      ? raw.sales.map((s) => ({ ...s, region: normalizeRegion(s.region) }))
      : DEFAULT_GUDANG_DATA.sales,
    stockIn: Array.isArray(raw.stockIn)
      ? raw.stockIn.map((e) => ({ ...e, region: normalizeRegion(e.region) }))
      : [],
    pickups: Array.isArray(raw.pickups)
      ? raw.pickups.map((p) => ({ ...p, region: normalizeRegion(p.region) }))
      : [],
    returns: Array.isArray(raw.returns)
      ? raw.returns.map((r) => ({ ...r, region: normalizeRegion(r.region) }))
      : [],
    payments: Array.isArray(raw.payments)
      ? raw.payments.map((p) => ({ ...p, region: normalizeRegion(p.region) }))
      : [],
    closings: Array.isArray(raw.closings)
      ? raw.closings.map((c) => ({ ...c, region: normalizeRegion(c.region) }))
      : [],
  };
}

export function GudangStoreProvider({ children }) {
  const [data, setData] = useState(() => sanitizeLoadedData(readStore(STORAGE_KEY, null)));

  useEffect(() => {
    writeStore(STORAGE_KEY, data);
  }, [data]);

  const metrics = useMemo(() => computeGudangMetrics(data), [data]);

  const setAppTitle = (title) => {
    setData((prev) => ({
      ...prev,
      appTitle: title.trim() || 'Laporan Gudang',
    }));
  };

  const addStockIn = ({ region, date, productId, qty, unit, totalPak, modalPerPak, note }) => {
    const entry = {
      id: `in-${Date.now()}`,
      region: normalizeRegion(region),
      date,
      productId,
      qty: Number(qty) || 0,
      unit,
      totalPak: Number(totalPak) || 0,
      modalPerPak: Number(modalPerPak) || 0,
      note: (note || '').trim(),
      createdAt: new Date().toISOString(),
    };
    setData((prev) => ({
      ...prev,
      stockIn: [entry, ...prev.stockIn],
    }));
  };

  const addPickup = ({ noteNumber, date, salesId, items }) => {
    const salesObj = data.sales.find((s) => s.id === salesId);
    const region = normalizeRegion(salesObj?.region);
    const enrichedItems = items.map((item) => {
      const prod = data.products.find((p) => p.id === item.productId);
      const unitPrice = getProductPriceByRegion(prod, region);
      const totalPak = Number(item.totalPak) || 0;
      return {
        ...item,
        totalPak,
        unitPrice,
        subtotal: totalPak * unitPrice,
      };
    });
    const totalValue = enrichedItems.reduce((acc, it) => acc + it.subtotal, 0);
    const pickup = {
      id: `np-${Date.now()}`,
      noteNumber: noteNumber.trim(),
      date,
      salesId,
      region,
      items: enrichedItems,
      totalValue,
      createdAt: new Date().toISOString(),
    };
    setData((prev) => ({
      ...prev,
      pickups: [pickup, ...prev.pickups],
    }));
  };

  const addReturn = ({ date, salesId, originNoteNumber, note, items }) => {
    const salesObj = data.sales.find((s) => s.id === salesId);
    const region = normalizeRegion(salesObj?.region);
    const entry = {
      id: `ret-${Date.now()}`,
      date,
      salesId,
      region,
      originNoteNumber: (originNoteNumber || '').trim(),
      note: (note || '').trim(),
      items,
      createdAt: new Date().toISOString(),
    };
    setData((prev) => ({
      ...prev,
      returns: [entry, ...prev.returns],
    }));
  };

  const addPayment = ({
    date,
    salesId,
    type,
    amount,
    refNumber,
    customerName,
    note,
    attachment,
  }) => {
    const salesObj = data.sales.find((s) => s.id === salesId);
    const region = normalizeRegion(salesObj?.region);
    const entry = {
      id: `pay-${Date.now()}`,
      date,
      salesId,
      region,
      type,
      amount: Number(amount) || 0,
      refNumber: (refNumber || '').trim(),
      customerName: (customerName || '').trim(),
      note: (note || '').trim(),
      attachment: attachment || null,
      createdAt: new Date().toISOString(),
    };
    setData((prev) => ({
      ...prev,
      payments: [entry, ...prev.payments],
    }));
  };

  const addClosing = ({ month, salesId, items }) => {
    const salesObj = data.sales.find((s) => s.id === salesId);
    const region = normalizeRegion(salesObj?.region);
    const totalSoldValue = items.reduce((acc, it) => acc + (Number(it.soldValue) || 0), 0);
    const entry = {
      id: `cls-${Date.now()}`,
      month: month || getCurrentMonthISO(),
      salesId,
      region,
      items,
      totalSoldValue,
      createdAt: new Date().toISOString(),
    };
    setData((prev) => ({
      ...prev,
      closings: [entry, ...prev.closings],
    }));
  };

  const upsertProduct = ({ id, name, priceKaltara, priceWahau, modalPerPak }) => {
    setData((prev) => {
      const existingIdx = id
        ? prev.products.findIndex((p) => p.id === id)
        : prev.products.findIndex((p) => p.name.toLowerCase() === name.trim().toLowerCase());

      const nextItem = {
        id: existingIdx >= 0 ? prev.products[existingIdx].id : `prod-${Date.now()}`,
        name: name.trim(),
        priceKaltara: Number(priceKaltara) || 0,
        priceWahau: Number(priceWahau) || 0,
        modalPerPak: Number(modalPerPak) || 0,
      };

      const nextProducts =
        existingIdx >= 0
          ? prev.products.map((p, i) => (i === existingIdx ? nextItem : p))
          : [...prev.products, nextItem];

      return { ...prev, products: nextProducts };
    });
  };

  const deleteProduct = (id) => {
    setData((prev) => ({
      ...prev,
      products: prev.products.filter((p) => p.id !== id),
    }));
  };

  const upsertSales = ({ id, name, region }) => {
    setData((prev) => {
      const existingIdx = id
        ? prev.sales.findIndex((s) => s.id === id)
        : prev.sales.findIndex((s) => s.name.toLowerCase() === name.trim().toLowerCase());

      const nextSeq = 14 + prev.sales.length * 4;
      const nextItem = {
        id: existingIdx >= 0 ? prev.sales[existingIdx].id : `SLS-0${nextSeq}`,
        name: name.trim(),
        region: normalizeRegion(region),
      };

      const nextSales =
        existingIdx >= 0
          ? prev.sales.map((s, i) => (i === existingIdx ? nextItem : s))
          : [...prev.sales, nextItem];

      return { ...prev, sales: nextSales };
    });
  };

  const deleteSales = (id) => {
    setData((prev) => ({
      ...prev,
      sales: prev.sales.filter((s) => s.id !== id),
    }));
  };

  const restoreBackup = (backupObj) => {
    const clean = sanitizeLoadedData(backupObj);
    setData(clean);
  };

  const resetAllLocalData = () => {
    const fresh = {
      ...DEFAULT_GUDANG_DATA,
      stockIn: [],
      pickups: [],
      returns: [],
      payments: [],
      closings: [],
    };
    setData(fresh);
  };

  return (
    <GudangStoreContext.Provider
      value={{
        data,
        metrics,
        setAppTitle,
        addStockIn,
        addPickup,
        addReturn,
        addPayment,
        addClosing,
        upsertProduct,
        deleteProduct,
        upsertSales,
        deleteSales,
        restoreBackup,
        resetAllLocalData,
      }}
    >
      {children}
    </GudangStoreContext.Provider>
  );
}

export function useGudangStore() {
  const ctx = useContext(GudangStoreContext);
  if (!ctx) {
    throw new Error('useGudangStore must be used within GudangStoreProvider');
  }
  return ctx;
}
