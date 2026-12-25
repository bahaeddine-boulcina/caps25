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

type Field = 'username' | 'password';

interface FieldErrors {
  username?: string;
  password?: string;
}

export default function LoginPage() {
  const { t } = useLang();
  const [submitting, setSubmitting] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginSuccess, setLoginSuccess] = useState<boolean>(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  function clearFieldError(field: Field) {
    setFieldErrors((prev) => {
      if (!(field in prev)) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setLoginError(null);
    setFieldErrors({});

    const form = e.currentTarget as HTMLFormElement;
    const usernameInput = form.elements.namedItem('username') as HTMLInputElement | null;
    const passwordInput = form.elements.namedItem('password') as HTMLInputElement | null;
    const username = (usernameInput?.value ?? '').trim();
    const password = passwordInput?.value ?? '';

    let invalid = false;
    let firstInvalid: HTMLInputElement | null = null;

    if (!username) {
      setFieldErrors((prev) => ({ ...prev, username: t('errUsernameRequired') }));
      invalid = true;
      firstInvalid = firstInvalid ?? usernameInput ?? null;
    }
    if (!password) {
      setFieldErrors((prev) => ({ ...prev, password: t('errPasswordRequired') }));
      invalid = true;
      firstInvalid = firstInvalid ?? passwordInput ?? null;
    }

    if (invalid) {
      setSubmitting(false);
      firstInvalid?.focus();
      return;
    }

    try {
      const response = await fetch(`${API_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });

      let data: { error?: string } = {};
      try {
        data = await response.json();
      } catch {
        // Non-JSON response (e.g. a 500 error page) — treat as a generic failure.
      }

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
    } catch {
      setLoginError(t('errorMessage'));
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
              className={`form-input${fieldErrors.username ? ' error' : ''}`}
              autoComplete="username"
              maxLength={50}
              placeholder={t('username')}
              required
              aria-invalid={!!fieldErrors.username}
              aria-describedby="admin-username-feedback"
              onChange={() => clearFieldError('username')}
            />
            <span
              id="admin-username-feedback"
              className={`form-feedback${fieldErrors.username ? ' visible' : ''}`}
            >
              {fieldErrors.username}
            </span>
          </div>

          <div className="form-group form-group-full">
            <label htmlFor="admin-password" className="form-label">{t('password')}</label>
            <input
              type="password"
              id="admin-password"
              name="password"
              className={`form-input${fieldErrors.password ? ' error' : ''}`}
              autoComplete="current-password"
              maxLength={100}
              placeholder={t('password')}
              required
              aria-invalid={!!fieldErrors.password}
              aria-describedby="admin-password-feedback"
              onChange={() => clearFieldError('password')}
            />
            <span
              id="admin-password-feedback"
              className={`form-feedback${fieldErrors.password ? ' visible' : ''}`}
            >
              {fieldErrors.password}
            </span>
          </div>

          <div className="form-group form-group-full">
            <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={submitting}>
              {submitting ? t('loggingIn') : t('loginBtn')}
            </button>
          </div>
        </div>

        {loginSuccess && (
          <div id="login-success-message" className="success-message visible" role="alert" aria-live="polite">
            <div className="success-check">&#10003;</div>
            <h3>{t('successTitleLogin')}</h3>
            <p id="login-success-message-text">{t('redirecting')}</p>
          </div>
        )}
        {loginError && (
          <div id="login-error-message" className="error-message visible" role="alert" aria-live="polite">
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
