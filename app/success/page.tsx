/**
 * Payment success page — shown after the payer returns from Chargily.
 * Displays submission details: name, DOB, amount, transaction ID, email, phone.
 * Includes Print Receipt and Download Receipt buttons.
 */

'use client';

import { useEffect, useState } from 'react';
import { useLang } from '@/components/lang-provider';
import Link from 'next/link';

interface Submission {
  id: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  submittedAt: string;
  paymentStatus: string;
  chargilyPaymentId: string | null;
  chargilyAmount: number | null;
  paymentMethod: string | null;
  failureReason: string | null;
  email: string | null;
  phone: string | null;
  tshirtNumber: number | null;
}

export default function SuccessPage() {
  const { lang, t } = useLang();
  const [submission, setSubmission] = useState<Submission | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const submissionId = params.get('submission_id');

    if (!submissionId) {
      setError('No submission ID found');
      setLoading(false);
      return;
    }

    fetch(`${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/api/submissions/public/${submissionId}`)
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load submission details');
        return res.json();
      })
      .then((data: Submission) => {
        setSubmission(data);
        setLoading(false);
      })
      .catch((err) => {
        console.error(err);
        setError(err.message || 'Failed to load submission details');
        setLoading(false);
      });
  }, []);

  const handlePrintReceipt = () => {
    if (!submission) return;
    const printContent = `
      <!DOCTYPE html>
      <html lang="${lang}">
      <head>
        <meta charset="UTF-8">
        <title>${t('receiptTitle')}</title>
        <style>
          body { font-family: system-ui, sans-serif; padding: 20px; color: #1f2933; }
          .receipt { max-width: 480px; margin: 0 auto; border: 2px solid var(--color-brand, #2e7d5b); border-radius: 12px; padding: 24px; background: #ffffff; }
          .receipt h2 { margin-top: 0; color: var(--color-brand, #2e7d5b); text-align: center; }
          .row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #e5e7eb; }
          .row:last-child { border-bottom: none; }
          .label { font-weight: 600; color: #6b7280; }
          .value { font-weight: 600; color: #111827; }
          .header { text-align: center; margin-bottom: 20px; }
          .header h1 { color: var(--color-brand, #2e7d5b); margin: 0; }
          @media print { body { padding: 0; } .receipt { border: none; box-shadow: none; } }
        </style>
      </head>
      <body>
        <div class="receipt">
          <div class="header">
            <h1>${t('receiptTitle')}</h1>
            <p>${t('dashboardTitle')}</p>
          </div>
          <div class="row"><span class="label">${t('firstName')} ${t('lastName')}:</span><span class="value">${submission.firstName} ${submission.lastName}</span></div>
          <div class="row"><span class="label">${t('dobCol')}:</span><span class="value">${new Date(submission.dateOfBirth).toLocaleDateString()}</span></div>
          <div class="row"><span class="label">${t('paymentAmount')}:</span><span class="value">${submission.chargilyAmount} DZD</span></div>
          <div class="row"><span class="label">${t('paymentMethod')}:</span><span class="value">${submission.paymentMethod || t('paymentMethodEdahabia')}</span></div>
          <div class="row"><span class="label">${t('transactionId')}:</span><span class="value">${submission.chargilyPaymentId || t('transactionIdN/A')}</span></div>
          <div class="row"><span class="label">${t('email')}:</span><span class="value">${submission.email || '—'}</span></div>
          <div class="row"><span class="label">${t('phone')}:</span><span class="value">${submission.phone || '—'}</span></div>
          <div class="row"><span class="label">${t('tshirtNumber')}:</span><span class="value">#${submission.tshirtNumber || '—'}</span></div>
          <div class="row"><span class="label">${t('statusLabel')}:</span><span class="value" style="color: var(--color-success, #27ae60);">${t('statusAccepted')}</span></div>
        </div>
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

  const handleDownloadReceipt = () => {
    if (!submission) return;
    const receiptText = `
${t('receiptTitle')}
======================
${t('firstName')} ${t('lastName')}: ${submission.firstName} ${submission.lastName}
${t('dobCol')}: ${new Date(submission.dateOfBirth).toLocaleDateString()}
${t('paymentAmount')}: ${submission.chargilyAmount} DZD
${t('paymentMethod')}: ${submission.paymentMethod || t('paymentMethodEdahabia')}
${t('transactionId')}: ${submission.chargilyPaymentId || t('transactionIdN/A')}
${t('email')}: ${submission.email || '—'}
${t('phone')}: ${submission.phone || '—'}
${t('tshirtNumber')}: #${submission.tshirtNumber || '—'}
${t('statusLabel')}: ${t('statusAccepted')}
======================
${t('dashboardTitle')}
${new Date().toLocaleDateString()}
    `;
    const blob = new Blob([receiptText], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `trek-receipt-${submission.id}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (loading) return null;

  if (error || !submission) {
    return (
      <main className="container">
        <section className="status-page">
          <h2>{t('errorTitle')}</h2>
          <p>{error || t('errorMessage')}</p>
          <Link href="/" className="btn btn-primary">
            {t('backHome')}
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main className="container">
      <section className="status-page">
        <h2>{t('paymentSuccessTitle')}</h2>
        <p>{t('paymentSuccessMessage')}</p>

        <div className="receipt">
          <h3>{t('receiptTitle')}</h3>
          <div className="receipt-row">
            <span className="receipt-label">{t('firstName')} {t('lastName')}:</span>
            <span className="receipt-value">{submission.firstName} {submission.lastName}</span>
          </div>
          <div className="receipt-row">
            <span className="receipt-label">{t('dobCol')}:</span>
            <span className="receipt-value">{new Date(submission.dateOfBirth).toLocaleDateString()}</span>
          </div>
          <div className="receipt-row">
            <span className="receipt-label">{t('paymentAmount')}:</span>
            <span className="receipt-value">{submission.chargilyAmount} DZD</span>
          </div>
          <div className="receipt-row">
            <span className="receipt-label">{t('paymentMethod')}:</span>
            <span className="receipt-value">{submission.paymentMethod || t('paymentMethodEdahabia')}</span>
          </div>
          <div className="receipt-row">
            <span className="receipt-label">{t('transactionId')}:</span>
            <span className="receipt-value">{submission.chargilyPaymentId || t('transactionIdN/A')}</span>
          </div>
          <div className="receipt-row">
            <span className="receipt-label">{t('email')}:</span>
            <span className="receipt-value">{submission.email || '—'}</span>
          </div>
          <div className="receipt-row">
            <span className="receipt-label">{t('phone')}:</span>
            <span className="receipt-value">{submission.phone || '—'}</span>
          </div>
          <div className="receipt-row">
            <span className="receipt-label">{t('tshirtNumber')}:</span>
            <span className="receipt-value">#{submission.tshirtNumber || '—'}</span>
          </div>
          <div className="receipt-row">
            <span className="receipt-label">{t('statusLabel')}:</span>
            <span className={`receipt-status status-${submission.paymentStatus}`}>
              {submission.paymentStatus === 'accepted' ? t('statusAccepted') : submission.paymentStatus}
            </span>
          </div>
        </div>

        <div className="receipt-actions">
          <button className="btn btn-primary" onClick={handlePrintReceipt}>
            {t('printReceipt')}
          </button>
          <button className="btn btn-outline" onClick={handleDownloadReceipt}>
            {t('downloadReceipt')}
          </button>
          <Link href="/" className="btn btn-outline">
            {t('backHome')}
          </Link>
        </div>
      </section>
    </main>
  );
}
