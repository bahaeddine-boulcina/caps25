/**
 * Public registration page (Trek Marathon).
 *
 * Client component — mirrors the original script.js behaviour:
 *  - 3-language UI with RTL (Arabic)
 *  - custom validation feedback
 *  - date picker (day / month / year selects)
 *  - hCaptcha invisible widget (optional, dev-friendly)
 *  - creates a Chargily (Edahabia) checkout session and redirects to pay
 */

'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { useLang } from '@/components/lang-provider';

const API_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

// Chargily mode — informational; the real test/live behaviour is driven by
// CHARGILY_API_BASE / CHARGILY_PRICE_ID on the server.
const CHARGILY_MODE = 'test';

// hCaptcha public site key. Empty = captcha disabled (development-friendly).
// Set NEXT_PUBLIC_HCAPTCHA_SITE_KEY in .env.local to enable in production.
const HCAPTCHA_SITE_KEY =
  typeof process !== 'undefined' && process.env.NEXT_PUBLIC_HCAPTCHA_SITE_KEY
    ? process.env.NEXT_PUBLIC_HCAPTCHA_SITE_KEY
    : '';

interface FormErrors {
  firstName?: string;
  lastName?: string;
  dob?: string;
  payment?: string;
  captcha?: string;
  chargily?: string;
}

export default function RegistrationPage() {
  const { lang, t } = useLang();

  const [hcaptchaConfigured, setHcaptchaConfigured] = useState<boolean>(!!HCAPTCHA_SITE_KEY);
  const [hcaptchaToken, setHcaptchaToken] = useState<string | null>(null);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);

  const hcaptchaWidgetRef = useRef<HTMLDivElement | null>(null);
  const chargilyErrorRef = useRef<HTMLSpanElement | null>(null);

  const nameRegex = /^[A-Za-zÀ-ÿ\u0600-\u06FF\s'-]{2,50}$/;

  // ------------------------------------------------------------------
  // Validation
  // ------------------------------------------------------------------
  const clearFeedback = useCallback((id: string) => {
    const input = document.getElementById(id);
    const err = document.getElementById(`${id}-error`);
    if (input) {
      input.classList.remove('error', 'success');
    }
    if (err) {
      err.textContent = '';
      err.classList.remove('visible');
    }
  }, []);

  const showError = useCallback((id: string, message: string) => {
    const input = document.getElementById(id);
    const err = document.getElementById(`${id}-error`);
    if (input) {
      input.classList.add('error');
      input.classList.remove('success');
    }
    if (err) {
      err.textContent = message;
      err.classList.add('visible');
    }
  }, []);

  const showSuccess = useCallback((id: string) => {
    const input = document.getElementById(id);
    const err = document.getElementById(`${id}-error`);
    if (input) {
      input.classList.add('success');
      input.classList.remove('error');
    }
    if (err) {
      err.textContent = '';
      err.classList.remove('visible');
    }
  }, []);

  const validateFirstName = useCallback(() => {
    const input = document.getElementById('first-name') as HTMLInputElement | null;
    const val = input?.value.trim() ?? '';
    if (!val) {
      showError('first-name', t('errFirstNameRequired'));
      return false;
    }
    if (!nameRegex.test(val)) {
      showError('first-name', t('errFirstNameFormat'));
      return false;
    }
    showSuccess('first-name');
    return true;
  }, [showError, showSuccess, t]);

  const validateLastName = useCallback(() => {
    const input = document.getElementById('last-name') as HTMLInputElement | null;
    const val = input?.value.trim() ?? '';
    if (!val) {
      showError('last-name', t('errLastNameRequired'));
      return false;
    }
    if (!nameRegex.test(val)) {
      showError('last-name', t('errLastNameFormat'));
      return false;
    }
    showSuccess('last-name');
    return true;
  }, [showError, showSuccess, t]);

  const getSelectedDob = useCallback((): string | null => {
    const day = (document.getElementById('dob-day') as HTMLSelectElement)?.value;
    const month = (document.getElementById('dob-month') as HTMLSelectElement)?.value;
    const year = (document.getElementById('dob-year') as HTMLSelectElement)?.value;
    if (!day || !month || !year) return null;
    return `${year}-${month}-${day}`;
  }, []);

  const validateDob = useCallback(() => {
    const dob = getSelectedDob();
    const dayInput = document.getElementById('dob-day') as HTMLSelectElement | null;
    const monthInput = document.getElementById('dob-month') as HTMLSelectElement | null;
    const yearInput = document.getElementById('dob-year') as HTMLSelectElement | null;
    const errEl = document.getElementById('date-of-birth-error');

    const setError = (msg: string) => {
      [dayInput, monthInput, yearInput].forEach((el) => {
        if (el) { el.classList.add('error'); el.classList.remove('success'); }
      });
      if (errEl) { errEl.textContent = msg; errEl.classList.add('visible'); }
    };
    const setOk = () => {
      [dayInput, monthInput, yearInput].forEach((el) => {
        if (el) { el.classList.remove('error'); el.classList.add('success'); }
      });
      if (errEl) { errEl.textContent = ''; errEl.classList.remove('visible'); }
    };

    if (!dob) { setError(t('errDobRequired')); return false; }

    const dobDate = new Date(dob);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (isNaN(dobDate.getTime()) || dobDate > today) {
      setError(t('errDobPast'));
      return false;
    }

    const ageMs = today.getTime() - dobDate.getTime();
    const ageYears = ageMs / (1000 * 60 * 60 * 24 * 365.25);
    if (ageYears < 8) {
      setError(t('errDobAge'));
      return false;
    }

    setOk();
    return true;
  }, [getSelectedDob, t]);

  const validatePaymentAmount = useCallback(() => {
    const input = document.getElementById('payment-amount') as HTMLInputElement | null;
    const val = parseInt(input?.value ?? '', 10);
    const err = document.getElementById('payment-amount-error');
    if (!input?.value || isNaN(val) || val < 100) {
      if (err) { err.textContent = t('errPaymentRequired'); err.classList.add('visible'); }
      if (input) { input.classList.add('error'); input.classList.remove('success'); }
      return false;
    }
    if (err) { err.textContent = ''; err.classList.remove('visible'); }
    if (input) { input.classList.add('success'); input.classList.remove('error'); }
    return true;
  }, [t]);

  // ------------------------------------------------------------------
  // Date picker initialization
  // ------------------------------------------------------------------
  useEffect(() => {
    const daySelect = document.getElementById('dob-day') as HTMLSelectElement | null;
    const monthSelect = document.getElementById('dob-month') as HTMLSelectElement | null;
    const yearSelect = document.getElementById('dob-year') as HTMLSelectElement | null;
    const currentYear = new Date().getFullYear();

    const monthNames: Record<string, string[]> = {
      en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
      fr: ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'],
      ar: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'],
    };

    if (daySelect) {
      daySelect.innerHTML = `<option value="" data-i18n="dobDay">${t('dobDay')}</option>`;
      for (let d = 1; d <= 31; d++) {
        const option = document.createElement('option');
        option.value = String(d).padStart(2, '0');
        option.textContent = String(d).padStart(2, '0');
        daySelect.appendChild(option);
      }
    }

    if (monthSelect) {
      monthSelect.innerHTML = `<option value="" data-i18n="dobMonth">${t('dobMonth')}</option>`;
      const months = monthNames[lang] ?? monthNames.en;
      months.forEach((name, index) => {
        const option = document.createElement('option');
        option.value = String(index + 1).padStart(2, '0');
        option.textContent = name;
        monthSelect.appendChild(option);
      });
    }

    if (yearSelect) {
      yearSelect.innerHTML = `<option value="" data-i18n="dobYear">${t('dobYear')}</option>`;
      for (let y = currentYear - 8; y >= 1900; y--) {
        const option = document.createElement('option');
        option.value = String(y);
        option.textContent = String(y);
        yearSelect.appendChild(option);
      }
    }
  }, [lang, t]);

  // ------------------------------------------------------------------
  // hCaptcha (invisible widget)
  // ------------------------------------------------------------------
  useEffect(() => {
    if (!HCAPTCHA_SITE_KEY || !(window as any).hcaptcha || !hcaptchaWidgetRef.current) return;
    try {
      (window as any).hcaptcha.render('hcaptcha-widget', {
        sitekey: HCAPTCHA_SITE_KEY,
        size: 'invisible',
        callback: (token: string) => {
          setHcaptchaToken(token);
          const err = document.getElementById('hcaptcha-error');
          if (err) { err.textContent = ''; err.classList.remove('visible'); }
        },
        'expired-callback': () => { setHcaptchaToken(null); },
        'error-callback': () => { setHcaptchaToken(null); },
      });
      setHcaptchaConfigured(true);
    } catch (e) {
      console.warn('hCaptcha: failed to render widget', e);
    }
  }, [HCAPTCHA_SITE_KEY]);

  // ------------------------------------------------------------------
  // Form submission
  // ------------------------------------------------------------------
  async function createCheckout() {
    const v1 = validateFirstName();
    const v2 = validateLastName();
    const v3 = validateDob();
    const v4 = validatePaymentAmount();

    if (!(v1 && v2 && v3 && v4)) return;

    // hCaptcha: trigger the challenge and wait for the callback-delivered token
    let captchaToken: string | null = null;
    if (hcaptchaConfigured) {
      const hcaptchaError = document.getElementById('hcaptcha-error');
      setHcaptchaToken(null);

      try {
        captchaToken = await new Promise((resolve, reject) => {
          let settled = false;
          const timeout = setTimeout(() => {
            if (!settled) {
              settled = true;
              reject(new Error('Captcha verification timed out. Please try again.'));
            }
          }, 30000);

          const pollInterval = setInterval(() => {
            if (hcaptchaToken) {
              clearInterval(pollInterval);
              clearTimeout(timeout);
              settled = true;
              resolve(hcaptchaToken);
            }
          }, 100);

          try {
            (window as any).hcaptcha?.execute();
          } catch (err) {
            clearInterval(pollInterval);
            clearTimeout(timeout);
            settled = true;
            reject(err);
          }
        });
      } catch (err) {
        if (hcaptchaError) {
          hcaptchaError.textContent = (err as Error).message || t('errCaptchaRequired');
          hcaptchaError.classList.add('visible');
        }
        return;
      }
    }

    const dob = getSelectedDob();
    const amount = parseInt((document.getElementById('payment-amount') as HTMLInputElement).value, 10);

    const chargilyError = document.getElementById('chargily-error')!;
    chargilyError.textContent = '';
    chargilyError.classList.remove('visible');

    setSubmitting(true);
    try {
      const response = await fetch(`${API_URL}/api/payments/checkout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstName: (document.getElementById('first-name') as HTMLInputElement).value.trim(),
          lastName: (document.getElementById('last-name') as HTMLInputElement).value.trim(),
          dateOfBirth: dob,
          amount,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        if (response.status === 409) {
          throw new Error(data.error || t('errorDuplicate'));
        }
        throw new Error(data.error || t('errorMessage'));
      }

      if (data.checkoutUrl) {
        // Redirect to Chargily payment page
        window.location.href = data.checkoutUrl;
      } else if (data.message) {
        chargilyError.textContent = data.message;
        chargilyError.classList.add('visible');
      } else {
        throw new Error(t('errorMessage'));
      }
    } catch (error) {
      console.error('Checkout error:', error);
      chargilyError.textContent = (error as Error).message;
      chargilyError.classList.add('visible');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="container">
      <section className="hero">
        <h2>{t('pageTitle')}</h2>
        <p>{t('heroDesc')}</p>
      </section>

      <form id="subscription-form" noValidate onSubmit={(e) => { e.preventDefault(); createCheckout(); }}>
        <div className="form-grid">
          <div className="form-group">
            <label htmlFor="first-name" className="form-label">{t('firstName')}</label>
            <input
              type="text"
              id="first-name"
              name="firstName"
              className="form-input"
              autoComplete="given-name"
              maxLength={50}
              placeholder={t('firstName')}
              onBlur={validateFirstName}
              onInput={() => clearFeedback('first-name')}
            />
            <span className="form-feedback" id="first-name-error"></span>
          </div>

          <div className="form-group">
            <label htmlFor="last-name" className="form-label">{t('lastName')}</label>
            <input
              type="text"
              id="last-name"
              name="lastName"
              className="form-input"
              autoComplete="family-name"
              maxLength={50}
              placeholder={t('lastName')}
              onBlur={validateLastName}
              onInput={() => clearFeedback('last-name')}
            />
            <span className="form-feedback" id="last-name-error"></span>
          </div>

          <div className="form-group">
            <label htmlFor="date-of-birth" className="form-label">{t('dateOfBirth')}</label>
            <div className="date-picker">
              <select id="dob-day" className="form-input date-select" aria-label={t('dobDay')} onChange={() => clearFeedback('date-of-birth')}>
                <option value="">{t('dobDay')}</option>
              </select>
              <select id="dob-month" className="form-input date-select" aria-label={t('dobMonth')} onChange={() => clearFeedback('date-of-birth')}>
                <option value="">{t('dobMonth')}</option>
              </select>
              <select id="dob-year" className="form-input date-select" aria-label={t('dobYear')} onChange={() => clearFeedback('date-of-birth')}>
                <option value="">{t('dobYear')}</option>
              </select>
            </div>
            <span className="form-feedback" id="date-of-birth-error"></span>
          </div>

          <div className="form-group form-group-full">
            <label htmlFor="payment-amount" className="form-label">{t('paymentAmount')}</label>
            <input
              type="number"
              id="payment-amount"
              name="paymentAmount"
              className="form-input"
              min={100}
              step={100}
              placeholder={t('paymentAmount')}
              onBlur={validatePaymentAmount}
              onInput={() => clearFeedback('payment-amount')}
            />
            <span className="form-feedback" id="payment-amount-error"></span>
          </div>

          {/* Chargily payment button */}
          <div className="form-group form-group-full">
            <button
              type="button"
              id="chargily-pay-btn"
              className="btn btn-primary btn-lg btn-block"
              disabled={submitting}
              onClick={createCheckout}
            >
              {submitting ? 'Processing…' : t('payWithChargily')}
            </button>
            <span className="form-feedback" id="chargily-error" ref={chargilyErrorRef}></span>
          </div>

          {/* hCaptcha widget (invisible) */}
          <div className="form-group form-group-full">
            <div className="hcaptcha-wrapper">
              <div className="h-captcha" id="hcaptcha-widget" ref={hcaptchaWidgetRef}></div>
              <span className="form-feedback" id="hcaptcha-error"></span>
            </div>
          </div>

          <div className="form-group form-group-full">
            <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={submitting}>
              {submitting ? 'Processing…' : t('payBtn')}
            </button>
          </div>
        </div>

        <div id="success-message" className="success-message" role="status" aria-live="polite">
          <div className="success-check">&#10003;</div>
          <h3>{t('successTitle')}</h3>
          <p>{t('successMessage')}</p>
        </div>

        <div id="error-message" className="error-message" role="alert" aria-live="polite">
          <div className="error-icon">&#9888;</div>
          <h3>{t('errorTitle')}</h3>
          <p id="error-message-text">{t('errorMessage')}</p>
        </div>
      </form>
    </main>
  );
}
