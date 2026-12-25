"use client";

import { createContext, useContext, useCallback, useEffect, useState } from 'react';
import { translations, getLangFromNavigator, type Lang } from './translations';

const LANG_KEY = 'trek_lang';

const LangContext = createContext<{
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (key: string) => string;
} | null>(null);

/** Re-apply direction + lang to the document element. */
function applyLang(lang: Lang) {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
}

export function LangProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>('en');

  useEffect(() => {
    try {
      const saved = localStorage.getItem(LANG_KEY);
      const initial: Lang =
        saved && Object.prototype.hasOwnProperty.call(translations, saved)
          ? (saved as Lang)
          : getLangFromNavigator();
      setLangState(initial);
      applyLang(initial);
    } catch {
      // localStorage unavailable — fall back to navigator default
      const initial = getLangFromNavigator();
      setLangState(initial);
      applyLang(initial);
    }
  }, []);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    applyLang(next);
    try {
      localStorage.setItem(LANG_KEY, next);
    } catch {
      // ignore
    }
  }, []);

  const t = useCallback(
    (key: string) => translations[lang][key] ?? key,
    [lang],
  );

  return (
    <LangContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LangContext.Provider>
  );
}

export function useLang() {
  const ctx = useContext(LangContext);
  if (!ctx) throw new Error('useLang must be used within a LangProvider');
  return ctx;
}
