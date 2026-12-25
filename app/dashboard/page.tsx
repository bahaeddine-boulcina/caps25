/**
 * Admin dashboard — registered candidates.
 *
 * Client component. On mount it verifies the admin session (redirects to /login
 * if invalid), then loads stats + submissions and polls every 5 seconds.
 * Auth is handled by the httpOnly session cookie (sent automatically same-origin).
 * View-only: admins can see submission details but cannot change payment status
 * from the dashboard (status changes come from the Chargily webhook).
 */

'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useLang } from '@/components/lang-provider';

const API_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

type Filter = 'all' | 'pending' | 'accepted' | 'denied';

interface Submission {
  id: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  submittedAt: string;
  paymentStatus: 'pending' | 'accepted' | 'denied';
  chargilyPaymentId: string | null;
  chargilyAmount: number | null;
  paymentMethod: string | null;
  failureReason: string | null;
  email: string | null;
  phone: string | null;
  tshirtNumber: number | null;
}

interface Stats { total: number; pending: number; accepted: number; denied: number; }

interface PageData {
  submissions: Submission[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

export default function DashboardPage() {
  const { lang, t } = useLang();
  const [allSubmissions, setAllSubmissions] = useState<Submission[]>([]);
  const [stats, setStats] = useState<Stats>({ total: 0, pending: 0, accepted: 0, denied: 0 });
  const [currentFilter, setCurrentFilter] = useState<Filter>('all');
  const [currentSearch, setCurrentSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [selectedSubmission, setSelectedSubmission] = useState<Submission | null>(null);
  const pollIntervalRef = useRef<number | null>(null);
  const [mounted, setMounted] = useState(false);

  // ------------------------------------------------------------------
  // Helpers
  // ------------------------------------------------------------------
  const formatDate = useCallback((isoString: string | null | undefined) => {
    if (!isoString) return '-';
    const d = new Date(isoString);
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}-${month}-${year}`;
  }, []);

  const escapeHtml = useCallback((text: string | null | undefined) => {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }, []);

  const getStatusLabel = useCallback((status: string) => {
    switch (status) {
      case 'accepted': return t('statusAccepted');
      case 'denied': return t('statusDenied');
      case 'pending':
      default: return t('statusPending');
    }
  }, [t]);

  const getStatusClass = useCallback((status: string) => `status-${status}`, []);

  // ------------------------------------------------------------------
  // Auth + data loading
  // ------------------------------------------------------------------
  async function verifySession() {
    try {
      const response = await fetch(`${API_URL}/api/auth/verify`);
      if (!response.ok) {
        window.location.href = '/login';
        return false;
      }
      return true;
    } catch {
      window.location.href = '/login';
      return false;
    }
  }

  async function loadStats() {
    try {
      const response = await fetch(`${API_URL}/api/submissions/stats`);
      if (!response.ok) throw new Error('Failed to fetch stats');
      const data: Stats = await response.json();
      setStats(data);
    } catch (e) {
      console.warn('Failed to fetch stats', e);
    }
  }

  async function loadSubmissions() {
    try {
      const params = new URLSearchParams();
      if (currentFilter !== 'all') params.append('status', currentFilter);
      if (currentSearch) params.append('search', currentSearch);
      params.append('page', String(currentPage));
      params.append('limit', '10');

      const response = await fetch(`${API_URL}/api/submissions?${params.toString()}`);
      if (!response.ok) throw new Error('Failed to fetch submissions');
      const data: PageData = await response.json();
      setAllSubmissions(data.submissions || []);
      setTotalPages(data.pagination?.totalPages || 1);
      setTotalCount(data.pagination?.total || 0);
      setCurrentPage(data.pagination?.page || 1);
    } catch (e) {
      console.warn('Failed to fetch submissions', e);
      setAllSubmissions([]);
    }
  }

  // Keep a ref to the latest loadSubmissions so the poll interval always
  // fetches the current page / filter / search instead of a stale closure.
  // Without this, polling keeps re-fetching page 1 and resets the current
  // page, which makes clicking "Next" appear to do nothing.
  const loadSubmissionsRef = useRef(loadSubmissions);
  loadSubmissionsRef.current = loadSubmissions;

  function startPolling() {
    stopPolling();
    pollIntervalRef.current = window.setInterval(async () => {
      await loadStats();
      await loadSubmissionsRef.current();
    }, 5000);
  }

  function stopPolling() {
    if (pollIntervalRef.current !== null) {
      window.clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    }
  }

  // ------------------------------------------------------------------
  // Rendered submission list (React-managed, no imperative DOM)
  // ------------------------------------------------------------------
  const filteredSubmissions = useCallback(() => {
    let filtered = allSubmissions;
    if (currentFilter !== 'all') {
      filtered = filtered.filter((s) => s.paymentStatus === currentFilter);
    }
    if (currentSearch) {
      const query = currentSearch.toLowerCase().trim();
      filtered = filtered.filter((s) => {
        const haystack = `${s.firstName} ${s.lastName} ${s.dateOfBirth}`.toLowerCase();
        return haystack.includes(query);
      });
    }
    return filtered;
  }, [allSubmissions, currentFilter, currentSearch]);

  // ------------------------------------------------------------------
  // Modal (view-only details)
  // ------------------------------------------------------------------
  function openModal(sub: Submission) {
    setSelectedSubmission(sub);
    document.body.style.overflow = 'hidden';
  }

  function closeModal() {
    document.body.style.overflow = '';
    setSelectedSubmission(null);
  }

  // ------------------------------------------------------------------
  // Print
  // ------------------------------------------------------------------
  function getFilterTitle() {
    switch (currentFilter) {
      case 'pending': return t('printTitlePending');
      case 'accepted': return t('printTitleAccepted');
      case 'denied': return t('printTitleDenied');
      default: return t('printTitleAll');
    }
  }

  // Fetch every matching submission across all pages so the printout is
  // never limited to the first page.
  async function fetchAllPrintSubmissions(baseParams: URLSearchParams): Promise<Submission[]> {
    const all: Submission[] = [];
    let page = 1;
    let totalPages = 1;
    try {
      do {
        baseParams.set('page', String(page));
        baseParams.set('limit', '100');

        const response = await fetch(`${API_URL}/api/submissions?${baseParams.toString()}`);
        if (!response.ok) throw new Error('Failed to fetch submissions for print');
        const data: PageData = await response.json();
        const subs = data.submissions || [];
        all.push(...subs);
        totalPages = data.pagination?.totalPages || 1;
        page += 1;
      } while (page <= totalPages);
    } catch (e) {
      console.warn('Failed to fetch all submissions for print', e);
      return filteredSubmissions();
    }
    return all;
  }

  async function doPrint() {
    const baseParams = new URLSearchParams();
    if (currentFilter !== 'all') baseParams.append('status', currentFilter);
    if (currentSearch) baseParams.append('search', currentSearch);

    const allPrintSubmissions = await fetchAllPrintSubmissions(baseParams);
    const filtered = allPrintSubmissions;
    const rows = filtered.map((sub, index) => `
      <tr>
        <td>${index + 1}</td>
        <td>${escapeHtml(sub.firstName)} ${escapeHtml(sub.lastName)}</td>
        <td>${formatDate(sub.dateOfBirth)}</td>
        <td>${formatDate(sub.submittedAt)}</td>
        <td><span class="status-badge ${getStatusClass(sub.paymentStatus)}">${getStatusLabel(sub.paymentStatus)}</span></td>
        <td>${sub.chargilyPaymentId || '—'}</td>
        <td>${sub.paymentMethod || '—'}</td>
        <td>${sub.chargilyAmount !== null ? sub.chargilyAmount + ' DZD' : '—'}</td>
        ${sub.failureReason ? `<td>${escapeHtml(sub.failureReason)}</td>` : '<td>—</td>'}
        <td>${sub.tshirtNumber !== null ? sub.tshirtNumber : '—'}</td>
        ${sub.email ? `<td>${escapeHtml(sub.email)}</td>` : '<td>—</td>'}
        ${sub.phone ? `<td>${escapeHtml(sub.phone)}</td>` : '<td>—</td>'}
      </tr>
    `).join('');

    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert('Popup blocked! Please allow popups for this site to print.');
      return;
    }
    printWindow.document.write(`
      <!DOCTYPE html>
      <html lang="${lang}">
      <head>
        <meta charset="UTF-8">
        <title>${getFilterTitle()}</title>
        <style>
          body { font-family: system-ui, sans-serif; padding: 20px; }
          .print-header { text-align: center; margin-bottom: 20px; }
          .print-header h2 { margin: 0 0 10px; color: #2e7d5b; }
          .print-header p { margin: 5px 0; color: #666; }
          table { width: 100%; border-collapse: collapse; margin-top: 20px; }
          th, td { border: 1px solid #ddd; padding: 8px; text-align: left; font-size: 12px; }
          th { background: #f5f5f5; font-weight: 600; }
          .status-badge { padding: 2px 8px; border-radius: 12px; font-size: 11px; font-weight: 600; }
          .status-pending { background: #fff3cd; color: #856404; }
          .status-accepted { background: #d4edda; color: #155724; }
          .status-denied { background: #f8d7da; color: #721c24; }
          @media print { .no-print { display: none; } }
        </style>
      </head>
      <body dir="${lang === 'ar' ? 'rtl' : 'ltr'}">
        <div class="print-header">
          <h2>${getFilterTitle()}</h2>
          <p>${t('dashboardTitle')} - ${new Date().toLocaleDateString()}</p>
          <p>${t('totalCandidates')}: ${filtered.length}</p>
        </div>
        <table class="print-table">
          <thead>
            <tr>
              <th>#</th>
              <th>${t('firstName')} ${t('lastName')}</th>
              <th>${t('dobCol')}</th>
              <th>${t('submittedCol')}</th>
              <th>${t('statusLabel')}</th>
              <th>${t('transactionId')}</th>
              <th>${t('paymentMethod')}</th>
              <th>${t('paymentAmount')}</th>
              <th>${t('failureReasonTitle')}</th>
              <th>${t('tshirtNumber')}</th>
              <th>${t('email')}</th>
              <th>${t('phone')}</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.onload = () => printWindow.print();
  }

  // ------------------------------------------------------------------
  // Init / cleanup
  // ------------------------------------------------------------------
  useEffect(() => {
    setMounted(true);
    (async () => {
      const ok = await verifySession();
      if (!ok) return;
      await loadStats();
      await loadSubmissions();
      startPolling();
    })();

    return () => stopPolling();
  }, []);

  // Reload submissions when page changes
  useEffect(() => {
    loadSubmissions();
  }, [currentPage]);

  // Re-render filter title / tab labels when language changes
  useEffect(() => {
    // no-op: labels are derived from `t()` and re-render automatically
  }, [lang]);

  if (!mounted) return null;

  const filtered = filteredSubmissions();

  return (
    <main className="container">
      <section className="dashboard-header">
        <div>
          <h2>{t('dashboardTitle')}</h2>
          <p>{t('registeredCandidates')}</p>
        </div>
        <div className="dashboard-stats">
          <div className="stat-card">
            <span className="stat-value">{stats.total}</span>
            <span className="stat-label">{t('totalCandidates')}</span>
          </div>
          <div className="stat-card">
            <span className="stat-value">{stats.pending}</span>
            <span className="stat-label">{t('pendingCandidates')}</span>
          </div>
          <div className="stat-card">
            <span className="stat-value">{stats.accepted}</span>
            <span className="stat-label">{t('acceptedCandidates')}</span>
          </div>
          <div className="stat-card">
            <span className="stat-value">{stats.denied}</span>
            <span className="stat-label">{t('deniedCandidates')}</span>
          </div>
        </div>
      </section>

      <div className="filter-tabs" role="tablist" aria-label="Filter candidates by status">
        <button
          className={`filter-tab ${currentFilter === 'all' ? 'active' : ''}`}
          role="tab"
          aria-selected={currentFilter === 'all'}
          data-filter="all"
          onClick={() => { setCurrentFilter('all'); setCurrentPage(1); }}
        >
          {t('filterAll')}
        </button>
        <button
          className={`filter-tab ${currentFilter === 'pending' ? 'active' : ''}`}
          role="tab"
          aria-selected={currentFilter === 'pending'}
          data-filter="pending"
          onClick={() => { setCurrentFilter('pending'); setCurrentPage(1); }}
        >
          {t('filterPending')}
        </button>
        <button
          className={`filter-tab ${currentFilter === 'accepted' ? 'active' : ''}`}
          role="tab"
          aria-selected={currentFilter === 'accepted'}
          data-filter="accepted"
          onClick={() => { setCurrentFilter('accepted'); setCurrentPage(1); }}
        >
          {t('filterAccepted')}
        </button>
        <button
          className={`filter-tab ${currentFilter === 'denied' ? 'active' : ''}`}
          role="tab"
          aria-selected={currentFilter === 'denied'}
          data-filter="denied"
          onClick={() => { setCurrentFilter('denied'); setCurrentPage(1); }}
        >
          {t('filterDenied')}
        </button>
      </div>

      <div className="toolbar">
        <div className="search-box">
          <label htmlFor="candidate-search" className="visually-hidden">{t('searchPlaceholder')}</label>
          <input
            type="search"
            id="candidate-search"
            className="search-input"
            placeholder={t('searchPlaceholder')}
            value={currentSearch}
            onChange={(e) => { setCurrentSearch(e.target.value); setCurrentPage(1); }}
          />
        </div>
        <div className="toolbar-actions">
          <button type="button" className="btn btn-outline" id="print-btn" onClick={doPrint}>
            {t('printList')}
          </button>
          <Link href="/tshirt-print" className="btn btn-primary">
            {t('printTshirts')}
          </Link>
        </div>
      </div>

      <div className="candidate-list">
        {filtered.length === 0 ? (
          <p className="empty-state">{t('noCandidates')}</p>
        ) : (
          filtered.map((sub) => (
            <article
              key={sub.id}
              className="candidate-card"
              tabIndex={0}
              role="button"
              aria-label={`${t('viewDetails')}: ${sub.firstName} ${sub.lastName}`}
              onClick={() => openModal(sub)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') openModal(sub); }}
            >
              <div className="candidate-info">
                <h4>{escapeHtml(sub.firstName)} {escapeHtml(sub.lastName)}</h4>
                <span className={`status-badge ${getStatusClass(sub.paymentStatus)}`}>
                  {getStatusLabel(sub.paymentStatus)}
                </span>
              </div>
            </article>
          ))
        )}
      </div>

      {totalPages > 1 && (
        <div className="pagination">
          <button
            className="btn btn-outline pagination-btn"
            data-page={currentPage - 1}
            disabled={currentPage <= 1}
            onClick={() => { if (currentPage > 1) setCurrentPage(currentPage - 1); }}
          >
            {t('prev')}
          </button>
          <span className="pagination-page">{currentPage} / {totalPages}</span>
          <button
            className="btn btn-outline pagination-btn"
            data-page={currentPage + 1}
            disabled={currentPage >= totalPages}
            onClick={() => { if (currentPage < totalPages) setCurrentPage(currentPage + 1); }}
          >
            {t('next')}
          </button>
        </div>
      )}

      {/* Candidate Detail Modal (view-only) */}
      <div
        className={`modal ${selectedSubmission ? 'visible' : ''}`}
        id="candidate-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        onClick={(e) => { if ((e.target as HTMLElement).id === 'candidate-modal') closeModal(); }}
      >
        <div className="modal-backdrop" id="modal-backdrop" onClick={closeModal} />
        <div className="modal-content" onClick={(e) => e.stopPropagation()}>
          <button className="modal-close" id="modal-close" aria-label={t('close')} onClick={closeModal}>
            &#215;
          </button>
          <h3 id="modal-title">{t('detailsTitle')}</h3>
          <div className="modal-body">
            <div className="detail-row">
              <span className="detail-label">{t('firstName')}</span>
              <span className="detail-value">{escapeHtml(selectedSubmission?.firstName)} {escapeHtml(selectedSubmission?.lastName)}</span>
            </div>
            <div className="detail-row">
              <span className="detail-label">{t('dobCol')}</span>
              <span className="detail-value">{formatDate(selectedSubmission?.dateOfBirth ?? null)}</span>
            </div>
            <div className="detail-row">
              <span className="detail-label">{t('submittedCol')}</span>
              <span className="detail-value">{formatDate(selectedSubmission?.submittedAt ?? null)}</span>
            </div>
            <div className="detail-row">
              <span className="detail-label">{t('statusLabel')}</span>
              <span className={`detail-value ${getStatusClass(selectedSubmission?.paymentStatus ?? 'pending')}`}>
                {getStatusLabel(selectedSubmission?.paymentStatus ?? 'pending')}
              </span>
            </div>
            {selectedSubmission && selectedSubmission.chargilyPaymentId && (
              <div className="detail-row">
                <span className="detail-label">{t('transactionId')}:</span>
                <span className="detail-value">{selectedSubmission.chargilyPaymentId}</span>
              </div>
            )}
            {selectedSubmission && selectedSubmission.paymentMethod && (
              <div className="detail-row">
                <span className="detail-label">{t('paymentMethod')}:</span>
                <span className="detail-value">{selectedSubmission.paymentMethod}</span>
              </div>
            )}
            {selectedSubmission && selectedSubmission.chargilyAmount !== null && (
              <div className="detail-row">
                <span className="detail-label">{t('paymentAmount')}:</span>
                <span className="detail-value">{selectedSubmission.chargilyAmount} DZD</span>
              </div>
            )}
            {selectedSubmission && selectedSubmission.failureReason && (
              <div className="detail-row">
                <span className="detail-label">{t('failureReasonTitle')}:</span>
                <span className="detail-value">{selectedSubmission.failureReason}</span>
              </div>
            )}
            {selectedSubmission && selectedSubmission.email && (
              <div className="detail-row">
                <span className="detail-label">{t('email')}:</span>
                <span className="detail-value">{selectedSubmission.email}</span>
              </div>
            )}
            {selectedSubmission && selectedSubmission.phone && (
              <div className="detail-row">
                <span className="detail-label">{t('phone')}:</span>
                <span className="detail-value">{selectedSubmission.phone}</span>
              </div>
            )}
            {selectedSubmission && selectedSubmission.tshirtNumber !== null && (
              <div className="detail-row">
                <span className="detail-label">{t('tshirtNumber')}:</span>
                <span className="detail-value">#{selectedSubmission.tshirtNumber}</span>
              </div>
            )}
          </div>
          <div className="modal-actions">
            <button className="btn btn-secondary" id="modal-close-btn" onClick={closeModal}>
              {t('close')}
            </button>
          </div>
        </div>
      </div>

      <footer className="footer">
        <div className="container">
          <p>&copy; <span id="year">{new Date().getFullYear()}</span> Trek Marathon. All rights reserved.</p>
        </div>
      </footer>
    </main>
  );
}
