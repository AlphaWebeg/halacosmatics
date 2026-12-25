import React, { createContext, useContext, useEffect, useState } from 'react';
import type { Lang } from '../types';

type Ctx = {
  lang: Lang;
  setLang: (l: Lang) => void;
  L: (ar: string, en?: string) => string;
  price: (n: number) => string;
};

const LanguageContext = createContext<Ctx>({ lang: 'ar', setLang: () => {}, L: (a) => a, price: (n) => `${n} ج.م` });

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    const saved = localStorage.getItem('hala_lang');
    return saved === 'en' ? 'en' : 'ar';
  });

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    localStorage.setItem('hala_lang', lang);
  }, [lang]);

  const L = (ar: string, en?: string) => (lang === 'ar' ? ar : (en || ar));
  const price = (n: number) => lang === 'ar' ? `${Number(n).toLocaleString('en-US')} ج.م` : `${Number(n).toLocaleString('en-US')} EGP`;

  return <LanguageContext.Provider value={{ lang, setLang: setLangState, L, price }}>{children}</LanguageContext.Provider>;
}

export const useLang = () => useContext(LanguageContext);
export const pick = (lang: Lang, ar: string, en: string) => lang === 'ar' ? ar : en;
