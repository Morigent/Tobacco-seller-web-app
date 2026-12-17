import React, { createContext, useContext, useState, useEffect } from 'react';
import { readStore, writeStore } from '../utils/format';

export const DEFAULT_PRICES = [
  { brand: 'Surya 12 (16 Batang)', price: 260000 },
  { brand: 'Sampoerna Mild 16', price: 295000 },
  { brand: 'Djarum Super 12', price: 245000 },
  { brand: 'Gudang Garam Filter', price: 250000 },
  { brand: 'LA Bold 20', price: 285000 },
];

export const DEFAULT_SALES = [
  { id: 'SLS-014', name: 'Budi Santoso', phone: '0812-3401-8890', area: 'Semarang Barat' },
  { id: 'SLS-018', name: 'Agus Pratama', phone: '0813-9022-4110', area: 'Semarang Timur' },
  { id: 'SLS-021', name: 'Dedi Kurniawan', phone: '0857-2711-0094', area: 'Ungaran' },
  { id: 'SLS-024', name: 'Rizky Ramadhan', phone: '0819-4480-2311', area: 'Kendal' },
];

export const BASE_REPORT_ROWS = [
  {
    id: 'base-1',
    sales: 'Budi Santoso',
    subtitle: 'Surya 12 · Sem. Barat',
    carried: 45,
    sold: 28,
    totalRp: 11700000,
  },
  {
    id: 'base-2',
    sales: 'Agus Pratama',
    subtitle: 'Sampoerna Mild 16 · Sem. Timur',
    carried: 38,
    sold: 38,
    totalRp: 11210000,
  },
  {
    id: 'base-3',
    sales: 'Dedi Kurniawan',
    subtitle: 'Djarum Super 12 · Ungaran',
    carried: 40,
    sold: 18,
    totalRp: 9800000,
  },
  {
    id: 'base-4',
    sales: 'Rizky Ramadhan',
    subtitle: 'Gudang Garam Filter · Kendal',
    carried: 25,
    sold: 10,
    totalRp: 5770000,
  },
];

export const DEFAULT_SALES_PRODUCTS = [
  { id: 'surya-12', name: 'Surya 12 (16 Batang)', carried: 20, price: 260000, defaultSold: 14 },
  { id: 'sampoerna-mild-16', name: 'Sampoerna Mild 16', carried: 15, price: 295000, defaultSold: 10 },
  { id: 'djarum-super-12', name: 'Djarum Super 12', carried: 10, price: 250000, defaultSold: 4 },
];

const AppStoreContext = createContext(null);

export function AppStoreProvider({ children }) {
  const [prices, setPrices] = useState(() => {
    const saved = readStore('sentosa_prices', null);
    return Array.isArray(saved) && saved.length > 0 ? saved : DEFAULT_PRICES;
  });

  const [salesAccounts, setSalesAccounts] = useState(() => {
    const saved = readStore('sentosa_sales', null);
    return Array.isArray(saved) && saved.length > 0 ? saved : DEFAULT_SALES;
  });

  const [extraAssignments, setExtraAssignments] = useState(() => {
    const saved = readStore('sentosa_extra_assignments', []);
    return Array.isArray(saved) ? saved : [];
  });

  const [salesSoldCounts, setSalesSoldCounts] = useState(() => {
    const saved = readStore('sentosa_sales_sold', null);
    if (Array.isArray(saved) && saved.length === DEFAULT_SALES_PRODUCTS.length) {
      return saved;
    }
    return DEFAULT_SALES_PRODUCTS.map((p) => p.defaultSold);
  });

  const [authSession, setAuthSession] = useState(() => ({
    role: readStore('sentosa_role', 'admin'),
    user: readStore('sentosa_user', 'hendra.admin@sentosakanvas.id'),
  }));

  useEffect(() => {
    writeStore('sentosa_prices', prices);
  }, [prices]);

  useEffect(() => {
    writeStore('sentosa_sales', salesAccounts);
  }, [salesAccounts]);

  useEffect(() => {
    writeStore('sentosa_extra_assignments', extraAssignments);
  }, [extraAssignments]);

  const login = (role, user) => {
    setAuthSession({ role, user });
    try {
      localStorage.setItem('sentosa_role', role);
      localStorage.setItem('sentosa_user', user);
    } catch {
      // Ignore storage error
    }
  };

  const addAssignment = ({ sales, product, slop, totalRp }) => {
    const entry = {
      id: `extra-${Date.now()}`,
      sales,
      product,
      subtitle: `${product} · Kanvas Hari Ini`,
      carried: slop,
      sold: 0,
      totalRp,
    };
    setExtraAssignments((prev) => [...prev, entry]);
  };

  const upsertPrice = (brand, price) => {
    setPrices((prev) => {
      const idx = prev.findIndex((item) => item.brand.toLowerCase() === brand.toLowerCase());
      if (idx >= 0) {
        return prev.map((item, i) => (i === idx ? { ...item, price } : item));
      }
      return [{ brand, price }, ...prev];
    });
  };

  const registerSalesAccount = ({ name, phone, area }) => {
    const seq = 25 + Math.max(0, salesAccounts.length - DEFAULT_SALES.length);
    const id = `SLS-0${seq}`;
    const newAccount = { id, name, phone, area };
    setSalesAccounts((prev) => [...prev, newAccount]);
    return newAccount;
  };

  const saveSalesSoldCounts = (counts) => {
    setSalesSoldCounts(counts);
    writeStore('sentosa_sales_sold', counts);
  };

  return (
    <AppStoreContext.Provider
      value={{
        prices,
        salesAccounts,
        extraAssignments,
        salesSoldCounts,
        authSession,
        login,
        addAssignment,
        upsertPrice,
        registerSalesAccount,
        saveSalesSoldCounts,
        setSalesSoldCounts,
      }}
    >
      {children}
    </AppStoreContext.Provider>
  );
}

export function useAppStore() {
  const ctx = useContext(AppStoreContext);
  if (!ctx) {
    throw new Error('useAppStore must be used within AppStoreProvider');
  }
  return ctx;
}
