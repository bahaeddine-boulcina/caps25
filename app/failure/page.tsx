/**
 * Payment failure page — shown when Chargily reports a failed payment.
 */

'use client';

import { useState, useEffect } from 'react';
import { useLang } from '@/components/lang-provider';
import Link from 'next/link';

export default function FailurePage() {
  const { lang, t } = useLang();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;

  return (
    <main className="container">
      <section className="status-page">
        <h2>{t('paymentFailureTitle')}</h2>
        <p>{t('paymentFailureMessage')}</p>
        <Link href="/" className="btn btn-primary">
          {t('backHome')}
        </Link>
      </section>
    </main>
  );
}
