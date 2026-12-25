"use client";

import Link from 'next/link';
import { useLang } from './lang-provider';

export function Header() {
  const { lang, setLang } = useLang();

  return (
    <header className="header">
      <div className="container">
        <div className="header-inner">
          <Link href="/" className="logo">
            Trek Marathon
          </Link>
          <div className="controls">
            <select
              id="language-switcher"
              aria-label="Choose language"
              value={lang}
              onChange={(e) => setLang(e.target.value as 'en' | 'fr' | 'ar')}
            >
              <option value="en">English</option>
              <option value="fr">Français</option>
              <option value="ar">العربية</option>
            </select>
          </div>
        </div>
      </div>
    </header>
  );
}
