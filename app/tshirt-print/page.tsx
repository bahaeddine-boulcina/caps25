/**
 * T-shirt print page — shows increment number and full name for each participant.
 * Used for printing t-shirt names/numbers.
 */

'use client';

import { useEffect, useState } from 'react';
import { useLang } from '@/components/lang-provider';
import Link from 'next/link';

interface Submission {
  id: string;
  firstName: string;
  lastName: string;
  tshirtNumber: number | null;
  paymentStatus: string;
}

export default function TshirtPrintPage() {
  const { lang, t } = useLang();
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams();
    params.append('page', '1');
    params.append('limit', '1000');

    fetch(`${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/api/submissions?${params.toString()}`, {
      headers: { Authorization: `Bearer ${localStorage.getItem('trek_admin_session') ?? ''}` },
    })
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load submissions');
        return res.json();
      })
      .then((data: { submissions: Submission[] }) => {
        // Sort by tshirt_number, filter only those with a number
        const sorted = (data.submissions || [])
          .filter((s) => s.tshirtNumber !== null)
          .sort((a, b) => (a.tshirtNumber ?? 0) - (b.tshirtNumber ?? 0));
        setSubmissions(sorted);
        setLoading(false);
      })
      .catch((err) => {
        console.error(err);
        setError(err.message || 'Failed to load submissions');
        setLoading(false);
      });
  }, []);

  const handlePrint = () => {
    const printContent = `
      <!DOCTYPE html>
      <html lang="${lang}">
      <head>
        <meta charset="UTF-8">
        <title>${t('tshirtPrintTitle')}</title>
        <style>
          body { font-family: system-ui, sans-serif; margin: 0; padding: 20px; }
          .tshirt-card { border: 2px solid #000; padding: 40px; margin: 20px 0; page-break-inside: avoid; text-align: center; }
          .number { font-size: 120px; font-weight: 900; color: #2e7d5b; line-height: 1; }
          .name { font-size: 48px; font-weight: 700; margin-top: 20px; }
          @media print { body { padding: 0; } .tshirt-card { border: 2px solid #000; } }
        </style>
      </head>
      <body>
        ${submissions.map((sub) => `
          <div class="tshirt-card">
            <div class="number">#${sub.tshirtNumber}</div>
            <div class="name">${sub.firstName} ${sub.lastName}</div>
          </div>
        `).join('')}
        <script>window.print();</script>
      </body>
      </html>
    `;
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(printContent);
      printWindow.document.close();
    }
  };

  if (loading) return null;

  if (error) {
    return (
      <main className="container">
        <section className="status-page">
          <h2>{t('errorTitle')}</h2>
          <p>{error}</p>
          <Link href="/dashboard" className="btn btn-primary">
            {t('backToDashboard')}
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main className="container">
      <section className="status-page">
        <h2>{t('tshirtPrintTitle')}</h2>
        <p>{t('tshirtPrintDescription')}</p>

        <button className="btn btn-primary" onClick={handlePrint}>
          {t('printTshirts')}
        </button>

        {submissions.length > 0 && (
          <div className="receipt" style={{ marginTop: '2rem' }}>
            <h3>{t('participantList')}</h3>
            {submissions.map((sub) => (
              <div key={sub.id} className="receipt-row">
                <span className="receipt-value">#{sub.tshirtNumber}</span>
                <span className="receipt-value">{sub.firstName} {sub.lastName}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
