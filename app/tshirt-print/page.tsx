/**
 * T-shirt print page — shows increment number and full name for each participant.
 * Simple ordered list for the printing service.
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
          h1 { text-align: center; font-size: 24px; margin-bottom: 30px; color: #2e7d5b; }
          .list { list-style: none; padding: 0; max-width: 400px; margin: 0 auto; }
          .list-item { border: 1px solid #000; padding: 15px 20px; margin: 8px 0; font-size: 18px; display: flex; justify-content: space-between; align-items: center; page-break-inside: avoid; }
          .number { font-size: 24px; font-weight: 900; color: #2e7d5b; }
          .name { font-weight: 600; }
          @media print { body { padding: 0; } }
        </style>
      </head>
      <body>
        <h1>${t('tshirtPrintTitle')}</h1>
        <ul class="list">
          ${submissions.map((sub) => `
            <li class="list-item">
              <span class="name">${sub.firstName} ${sub.lastName}</span>
              <span class="number">#${sub.tshirtNumber}</span>
            </li>
          `).join('')}
        </ul>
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
            <ol style={{ paddingLeft: '1.5rem' }}>
              {submissions.map((sub) => (
                <li key={sub.id} style={{ marginBottom: '0.5rem' }}>
                  #{sub.tshirtNumber} — {sub.firstName} {sub.lastName}
                </li>
              ))}
            </ol>
          </div>
        )}
      </section>
    </main>
  );
}
