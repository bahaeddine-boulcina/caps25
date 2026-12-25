/**
 * Payment failure page — shown when Chargily reports a failed payment.
 * Displays submission details and failure reason.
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

export default function FailurePage() {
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
        <h2>{t('paymentFailureTitle')}</h2>
        <p>{t('paymentFailureMessage')}</p>

        {submission.failureReason && (
          <div className="failure-reason">
            <h3>{t('failureReasonTitle')}</h3>
            <p>{submission.failureReason}</p>
          </div>
        )}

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
            <span className="receipt-label">{t('statusLabel')}:</span>
            <span className={`receipt-status status-${submission.paymentStatus}`}>
              {submission.paymentStatus === 'denied' ? t('statusDenied') : submission.paymentStatus}
            </span>
          </div>
        </div>

        <Link href="/" className="btn btn-primary">
          {t('tryAgain')}
        </Link>
        <Link href="/" className="btn btn-outline">
          {t('backHome')}
        </Link>
      </section>
    </main>
  );
}
