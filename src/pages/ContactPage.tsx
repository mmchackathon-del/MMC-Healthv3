import React, { useState } from 'react';
import { CheckCircle2, Info, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { submitContactInquiryToSupabase } from '../lib/adminService';
import { formatIsoDate } from '../i18n';
import {
  buildContactSubmission,
  validateContactForm,
  type ContactFormErrors,
  type ContactFormInput,
  type ContactSubmission,
} from '../utils/validation';
import {
  clearContactSubmissions,
  readContactSubmissions,
  saveContactSubmission,
} from '../utils/storage';
import { Button } from '../components/ui/Button';
import { ErrorState } from '../components/ui/Feedback';

const EMPTY_FORM: ContactFormInput = {
  name: '',
  email: '',
  subject: '',
  message: '',
};

export function ContactPage() {
  const { t, language, pushToast } = useApp();
  const { user } = useAuth();
  const [form, setForm] = useState<ContactFormInput>(EMPTY_FORM);
  const [errors, setErrors] = useState<ContactFormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [lastSubmission, setLastSubmission] = useState<ContactSubmission | null>(null);
  const [savedItems, setSavedItems] = useState<ContactSubmission[]>(() => {
    const res = readContactSubmissions();
    return res.data ?? [];
  });

  const handleChange = (field: keyof ContactFormInput, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);

    const validationErrors = validateContactForm(form, t.contactPage.validation);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setLastSubmission(null);
      return;
    }

    setSubmitting(true);
    const submission = buildContactSubmission(form);
    const result = saveContactSubmission(submission);

    if (!result.ok) {
      setSubmitError(result.error ?? t.common.errorTitle);
      setSubmitting(false);
      pushToast({
        title: t.contactPage.errorBannerTitle,
        description: result.error,
        tone: 'error',
      });
      return;
    }

    await submitContactInquiryToSupabase(submission, user?.id);

    setSavedItems(result.data ?? []);
    setLastSubmission(submission);
    setForm(EMPTY_FORM);
    setErrors({});
    setSubmitting(false);

    pushToast({
      title: t.contactPage.successTitle,
      description: `${t.contactPage.referenceLabel}: ${submission.id}`,
      tone: 'success',
    });
  };

  const handleClearHistory = () => {
    const result = clearContactSubmissions();
    if (result.ok) {
      setSavedItems([]);
      setLastSubmission(null);
      pushToast({
        title: t.contactPage.clearedToast,
        tone: 'info',
      });
    } else {
      setSubmitError(result.error ?? t.common.errorTitle);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <header className="max-w-2xl">
        <p className="text-sm font-medium text-brand">{t.nav.contact}</p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          {t.contactPage.pageHeading}
        </h1>
        <p className="mt-3 text-base leading-relaxed text-ink-muted">
          {t.contactPage.pageDescription}
        </p>
      </header>

      <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* Form column */}
        <section className="lg:col-span-7" aria-labelledby="contact-form-heading">
          <div className="rounded-xl border border-border bg-surface p-6 sm:p-8">
            <h2 id="contact-form-heading" className="text-xl font-semibold text-ink">
              {t.contactPage.formHeading}
            </h2>

            <div className="mt-4 flex items-start gap-3 rounded-lg border border-border bg-surface-subtle p-3.5 text-sm leading-relaxed text-ink-secondary">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
              <p>{t.contactPage.persistenceNotice}</p>
            </div>

            {lastSubmission ? (
              <div
                role="status"
                aria-live="polite"
                className="mt-5 flex items-start gap-3 rounded-lg border border-success/35 bg-success-soft p-4"
              >
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" aria-hidden="true" />
                <div className="text-sm">
                  <p className="font-semibold text-ink">{t.contactPage.successTitle}</p>
                  <p className="mt-1 text-ink-secondary">{t.contactPage.successMessage}</p>
                  <p className="mt-2 font-medium text-ink tabular-nums">
                    {t.contactPage.referenceLabel}: {lastSubmission.id}
                  </p>
                </div>
              </div>
            ) : null}

            {submitError ? (
              <div className="mt-5">
                <ErrorState title={t.contactPage.errorBannerTitle} description={submitError} />
              </div>
            ) : null}

            <form onSubmit={(e) => void handleSubmit(e)} noValidate className="mt-6 space-y-5">
              <div>
                <label htmlFor="contact-name" className="block text-sm font-medium text-ink">
                  {t.contactPage.nameLabel}
                </label>
                <input
                  id="contact-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  required
                  value={form.name}
                  onChange={(e) => handleChange('name', e.target.value)}
                  placeholder={t.contactPage.namePlaceholder}
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby={errors.name ? 'contact-name-error' : undefined}
                  className={`mt-1.5 min-h-12 w-full rounded-lg border bg-canvas px-3.5 text-base text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 ${
                    errors.name
                      ? 'border-emergency focus:border-emergency focus:ring-emergency/25'
                      : 'border-border-strong focus:border-brand focus:ring-brand/25'
                  }`}
                />
                {errors.name ? (
                  <p id="contact-name-error" role="alert" className="mt-1.5 text-sm text-emergency">
                    {errors.name}
                  </p>
                ) : null}
              </div>

              <div>
                <label htmlFor="contact-email" className="block text-sm font-medium text-ink">
                  {t.contactPage.emailLabel}
                </label>
                <input
                  id="contact-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={form.email}
                  onChange={(e) => handleChange('email', e.target.value)}
                  placeholder={t.contactPage.emailPlaceholder}
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? 'contact-email-error' : undefined}
                  className={`mt-1.5 min-h-12 w-full rounded-lg border bg-canvas px-3.5 text-base text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 ${
                    errors.email
                      ? 'border-emergency focus:border-emergency focus:ring-emergency/25'
                      : 'border-border-strong focus:border-brand focus:ring-brand/25'
                  }`}
                />
                {errors.email ? (
                  <p id="contact-email-error" role="alert" className="mt-1.5 text-sm text-emergency">
                    {errors.email}
                  </p>
                ) : null}
              </div>

              <div>
                <label htmlFor="contact-subject" className="block text-sm font-medium text-ink">
                  {t.contactPage.subjectLabel}
                </label>
                <input
                  id="contact-subject"
                  name="subject"
                  type="text"
                  required
                  value={form.subject}
                  onChange={(e) => handleChange('subject', e.target.value)}
                  placeholder={t.contactPage.subjectPlaceholder}
                  aria-invalid={Boolean(errors.subject)}
                  aria-describedby={errors.subject ? 'contact-subject-error' : undefined}
                  className={`mt-1.5 min-h-12 w-full rounded-lg border bg-canvas px-3.5 text-base text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 ${
                    errors.subject
                      ? 'border-emergency focus:border-emergency focus:ring-emergency/25'
                      : 'border-border-strong focus:border-brand focus:ring-brand/25'
                  }`}
                />
                {errors.subject ? (
                  <p id="contact-subject-error" role="alert" className="mt-1.5 text-sm text-emergency">
                    {errors.subject}
                  </p>
                ) : null}
              </div>

              <div>
                <label htmlFor="contact-message" className="block text-sm font-medium text-ink">
                  {t.contactPage.messageLabel}
                </label>
                <textarea
                  id="contact-message"
                  name="message"
                  rows={5}
                  required
                  value={form.message}
                  onChange={(e) => handleChange('message', e.target.value)}
                  placeholder={t.contactPage.messagePlaceholder}
                  aria-invalid={Boolean(errors.message)}
                  aria-describedby={errors.message ? 'contact-message-error' : undefined}
                  className={`mt-1.5 w-full rounded-lg border bg-canvas px-3.5 py-3 text-base text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 ${
                    errors.message
                      ? 'border-emergency focus:border-emergency focus:ring-emergency/25'
                      : 'border-border-strong focus:border-brand focus:ring-brand/25'
                  }`}
                />
                {errors.message ? (
                  <p id="contact-message-error" role="alert" className="mt-1.5 text-sm text-emergency">
                    {errors.message}
                  </p>
                ) : null}
              </div>

              <div className="pt-1">
                <Button type="submit" variant="primary" size="lg" disabled={submitting}>
                  {submitting ? t.contactPage.submittingLabel : t.contactPage.submitLabel}
                </Button>
              </div>
            </form>
          </div>
        </section>

        {/* Sidebar column */}
        <aside className="space-y-8 lg:col-span-5">
          <div className="rounded-xl border border-border bg-surface p-6">
            <h2 className="text-lg font-semibold text-ink">{t.contactPage.channelsHeading}</h2>
            <dl className="mt-4 divide-y divide-border text-sm">
              {t.contactPage.channels.map((ch) => (
                <div key={ch.label} className="py-3.5 first:pt-0 last:pb-0">
                  <dt className="font-medium text-ink-secondary">{ch.label}</dt>
                  <dd className="mt-0.5 text-base font-semibold text-ink">{ch.value}</dd>
                  <dd className="mt-1 text-xs text-ink-muted">{ch.note}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="rounded-xl border border-border bg-surface p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-ink">{t.contactPage.savedHeading}</h2>
                <p className="mt-1 text-sm text-ink-muted">{t.contactPage.savedDescription}</p>
              </div>
              {savedItems.length > 0 ? (
                <button
                  type="button"
                  onClick={handleClearHistory}
                  aria-label={t.contactPage.clearHistoryLabel}
                  className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-medium text-ink-secondary hover:bg-surface-subtle hover:text-emergency cursor-pointer cc-transition"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.common.clear}</span>
                </button>
              ) : null}
            </div>

            {savedItems.length === 0 ? (
              <p className="mt-4 border-t border-border pt-4 text-sm text-ink-muted">
                {t.contactPage.savedEmpty}
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-border border-t border-border">
                {savedItems.map((item) => (
                  <li key={item.id} className="py-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                      <span className="font-medium text-brand tabular-nums">{item.id}</span>
                      <span className="tabular-nums">
                        {formatIsoDate(item.createdAt, language)}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-ink">{item.subject}</p>
                    <p className="mt-1 line-clamp-2 text-sm text-ink-secondary">{item.message}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
