/**
 * Payment success page — shown after the payer returns from Chargily.
 */

'use client';

import { useEffect, useState } from 'react';
import { useLang } from '@/components/lang-provider';
import Link from 'next/link';

export default function SuccessPage() {
  const { lang, t } = useLang();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    // Don't auto-redirect: let the user read the confirmation, then offer
    // a link back home. (Chargily already redirected here after payment.)
  }, []);

  if (!mounted) return null;

  return (
    <main className="container">
      <section className="status-page">
        <h2>{t('paymentSuccessTitle')}</h2>
        <p>{t('paymentSuccessMessage')}</p>
        <Link href="/" className="btn btn-primary">
          {t('backHome')}
        </Link>
      </section>
    </main>
  );
}
