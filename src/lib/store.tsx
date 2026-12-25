import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { DEFAULT_SETTINGS, fetchBootstrap } from './api';
import type { Product, Review, Settings } from '../types';

type StoreCtx = {
  products: Product[];
  reviews: Review[];
  settings: Settings;
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
};

const StoreContext = createContext<StoreCtx>({
  products: [],
  reviews: [],
  settings: DEFAULT_SETTINGS,
  loading: true,
  error: null,
  reload: async () => {},
});

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchBootstrap();
      setProducts(data.products);
      setReviews(data.reviews);
      setSettings(data.settings);
    } catch (e: any) {
      setError(e?.message || 'تعذّر تحميل بيانات المتجر من Supabase');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <StoreContext.Provider value={{ products, reviews, settings, loading, error, reload: load }}>
      {children}
    </StoreContext.Provider>
  );
}

export const useStore = () => useContext(StoreContext);
