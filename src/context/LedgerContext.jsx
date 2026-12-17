import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  api,
  archiveLedgerProduct,
  archiveLedgerSales,
  postClosing,
  postDailyReport,
  postPayment,
  postPickup,
  postReturn,
  postStockIn,
  saveLedgerProduct,
  saveLedgerSales,
} from '../services/ledgerApi';
import { computeGudangMetrics } from '../utils/gudang';
import { useAuth } from './AuthContext';

const LedgerContext = createContext(null);

const EMPTY_SNAPSHOT = {
  products: [],
  sales: [],
  stockIn: [],
  pickups: [],
  returns: [],
  payments: [],
  closings: [],
  dailyReports: [],
};

function snapshotToData(res) {
  if (!res || typeof res !== 'object') return { ...EMPTY_SNAPSHOT };
  const snapshot = res.snapshot || res;
  const sales = Array.isArray(snapshot.sales)
    ? snapshot.sales.map((s) => ({ ...s, active: s.active !== false }))
    : [];
  const products = Array.isArray(snapshot.products)
    ? snapshot.products.map((p) => ({ ...p, active: p.active !== false }))
    : [];
  return {
    appTitle: snapshot.appTitle || 'Laporan Gudang',
    products,
    sales,
    stockIn: Array.isArray(snapshot.stockIn) ? snapshot.stockIn : [],
    pickups: Array.isArray(snapshot.pickups) ? snapshot.pickups : [],
    returns: Array.isArray(snapshot.returns) ? snapshot.returns : [],
    payments: Array.isArray(snapshot.payments) ? snapshot.payments : [],
    closings: Array.isArray(snapshot.closings) ? snapshot.closings : [],
    dailyReports: Array.isArray(snapshot.dailyReports) ? snapshot.dailyReports : [],
  };
}

export function LedgerProvider({ children }) {
  const { token } = useAuth();
  const [data, setData] = useState({ ...EMPTY_SNAPSHOT });
  const [serverMetrics, setServerMetrics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    try {
      const res = await api.get('/ledger/snapshot');
      setData(snapshotToData(res));
      setServerMetrics(res && res.metrics ? res.metrics : null);
      setError('');
    } catch (err) {
      setError(err.message || 'Gagal memuat data gudang dari server.');
    }
  }, []);

  useEffect(() => {
    if (!token) {
      setData({ ...EMPTY_SNAPSHOT });
      setServerMetrics(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    refresh().finally(() => setLoading(false));
  }, [token, refresh]);

  const metrics = useMemo(
    () => serverMetrics || computeGudangMetrics(data),
    [serverMetrics, data]
  );

  const mutate = useCallback(
    async (fn, onError) => {
      setError('');
      try {
        await fn();
        await refresh();
        return true;
      } catch (err) {
        setError(err.message || 'Operasi gagal.');
        if (onError) onError(err);
        return false;
      }
    },
    [refresh]
  );

  const setAppTitle = useCallback(
    (title) => {
      // App title is a local display preference; kept client-side.
      setData((prev) => ({ ...prev, appTitle: title.trim() || 'Laporan Gudang' }));
    },
    []
  );

  const addStockIn = useCallback(
    (payload) => mutate(() => postStockIn(payload)),
    [mutate]
  );

  const addPickup = useCallback((payload) => mutate(() => postPickup(payload)), [mutate]);

  const addReturn = useCallback((payload) => mutate(() => postReturn(payload)), [mutate]);

  const addPayment = useCallback((payload) => mutate(() => postPayment(payload)), [mutate]);

  const addClosing = useCallback((payload) => mutate(() => postClosing(payload)), [mutate]);

  const addDailyReport = useCallback(
    (payload) => mutate(() => postDailyReport(payload)),
    [mutate]
  );

  const upsertProduct = useCallback(
    (payload) => mutate(() => saveLedgerProduct(payload)),
    [mutate]
  );

  const archiveProduct = useCallback(
    (id, archived) => mutate(() => archiveLedgerProduct(id, archived)),
    [mutate]
  );

  const upsertSales = useCallback(
    (payload) => mutate(() => saveLedgerSales(payload)),
    [mutate]
  );

  const archiveSales = useCallback(
    (id, archived) => mutate(() => archiveLedgerSales(id, archived)),
    [mutate]
  );


  return (
    <LedgerContext.Provider
      value={{
        data,
        metrics,
        loading,
        error,
        refresh,
        setAppTitle,
        addStockIn,
        addPickup,
        addReturn,
        addPayment,
        addClosing,
        addDailyReport,
        upsertProduct,
        archiveProduct,
        upsertSales,
        archiveSales,
      }}
    >
      {children}
    </LedgerContext.Provider>
  );
}

export function useLedger() {
  const ctx = useContext(LedgerContext);
  if (!ctx) {
    throw new Error('useLedger must be used within LedgerProvider');
  }
  return ctx;
}
