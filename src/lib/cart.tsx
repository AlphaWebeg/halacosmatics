import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { Product, Variant } from '../types';

export interface CartLine {
  key: string;
  product_id: number;
  slug: string;
  name_ar: string;
  name_en: string;
  image: string;
  variant_label: string;
  unit_price: number;
  qty: number;
}

type Ctx = {
  lines: CartLine[];
  open: boolean;
  setOpen: (v: boolean) => void;
  add: (product: Product, variant?: Variant, qty?: number) => void;
  update: (key: string, qty: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  count: number;
  subtotal: number;
};

const CartContext = createContext<Ctx>({} as Ctx);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>(() => {
    try { return JSON.parse(localStorage.getItem('hala_cart') || '[]'); } catch { return []; }
  });
  const [open, setOpen] = useState(false);

  useEffect(() => { localStorage.setItem('hala_cart', JSON.stringify(lines)); }, [lines]);

  const add = (product: Product, variant?: Variant, qty = 1) => {
    const v = variant || product.variants?.[0];
    const label = v?.label_ar || '';
    const price = v?.price ?? product.price;
    const key = `${product.id}::${label}`;
    setLines(prev => {
      const exists = prev.find(l => l.key === key);
      if (exists) return prev.map(l => l.key === key ? { ...l, qty: Math.min(20, l.qty + qty) } : l);
      return [...prev, {
        key, product_id: product.id, slug: product.slug,
        name_ar: product.name_ar, name_en: product.name_en,
        image: product.images?.[0] || '', variant_label: label,
        unit_price: price, qty,
      }];
    });
    setOpen(true);
  };
  const update = (key: string, qty: number) => setLines(prev => qty <= 0 ? prev.filter(l => l.key !== key) : prev.map(l => l.key === key ? { ...l, qty: Math.min(20, qty) } : l));
  const remove = (key: string) => setLines(prev => prev.filter(l => l.key !== key));
  const clear = () => setLines([]);

  const count = useMemo(() => lines.reduce((s, l) => s + l.qty, 0), [lines]);
  const subtotal = useMemo(() => lines.reduce((s, l) => s + l.unit_price * l.qty, 0), [lines]);

  return <CartContext.Provider value={{ lines, open, setOpen, add, update, remove, clear, count, subtotal }}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);
