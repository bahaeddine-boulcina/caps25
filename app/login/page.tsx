/**
 * Admin login page (Trek Marathon).
 *
 * Client component — posts credentials to /api/auth/login. The server sets an
 * httpOnly session cookie, so the browser never holds the raw token.
 */

'use client';

import { useState } from 'react';
import { useLang } from '@/components/lang-provider';
import Link from 'next/link';

const API_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

export default function LoginPage() {
  const { lang, t } = useLang();
  const [submitting, setSubmitting] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginSuccess, setLoginSuccess] = useState<boolean>(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setLoginError(null);

    const form = e.currentTarget as HTMLFormElement;
    const username = (form.elements.namedItem('username') as HTMLInputElement).value.trim();
    const password = (form.elements.namedItem('password') as HTMLInputElement).value;

    if (!username || !password) {
      setLoginError(t('errorRequired'));
      setSubmitting(false);
      return;
    }

    try {
      const response = await fetch(`${API_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        setLoginError(data.error || t('invalidCredentials'));
        setSubmitting(false);
        return;
      }

      // Show success message briefly before redirecting to dashboard
      setLoginError(null);
      setLoginSuccess(true);

      // Server set the httpOnly session cookie. Redirect to dashboard.
      setTimeout(() => {
        window.location.href = '/dashboard';
      }, 800);
    } catch (error) {
      setLoginError((error as Error).message);
      setSubmitting(false);
    }
  }

  return (
    <main className="container">
      <section className="hero login-hero">
        <h2>{t('loginTitle')}</h2>
        <p>{t('loginDesc')}</p>
      </section>

      <form id="login-form" noValidate className="login-form" onSubmit={handleSubmit}>
        <div className="form-grid">
          <div className="form-group form-group-full">
            <label htmlFor="admin-username" className="form-label">{t('username')}</label>
            <input
              type="text"
              id="admin-username"
              name="username"
              className="form-input"
              autoComplete="username"
              maxLength={50}
              placeholder={t('username')}
              required
            />
            <span className="form-feedback" id="admin-username-error"></span>
          </div>

          <div className="form-group form-group-full">
            <label htmlFor="admin-password" className="form-label">{t('password')}</label>
            <input
              type="password"
              id="admin-password"
              name="password"
              className="form-input"
              autoComplete="current-password"
              maxLength={100}
              placeholder={t('password')}
              required
            />
            <span className="form-feedback" id="admin-password-error"></span>
          </div>

          <div className="form-group form-group-full">
            <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={submitting}>
              {submitting ? 'Logging in…' : t('loginBtn')}
            </button>
          </div>
        </div>

        {loginSuccess && (
          <div id="login-success-message" className="success-message" role="alert" aria-live="polite">
            <div className="success-check">&#10003;</div>
            <h3>{t('successTitleLogin')}</h3>
            <p id="login-success-message-text">{t('redirecting')}</p>
          </div>
        )}
        {loginError && (
          <div id="login-error-message" className="error-message" role="alert" aria-live="polite">
            <div className="error-icon">&#9888;</div>
            <h3>{t('errorTitle')}</h3>
            <p id="login-error-message-text">{loginError}</p>
          </div>
        )}

        <div className="login-footer">
          <Link href="/" className="btn btn-outline">
            {t('backToSite')}
          </Link>
        </div>
      </form>
    </main>
  );
}
