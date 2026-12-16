'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import site from '@/data/site.json';
import FlairButton from './FlairButton';
import { ArrowIcon, CheckIcon } from './Icons';

type Status = 'idle' | 'sending' | 'sent' | 'mailto' | 'error';

// Prefer backend-api (Prisma). Fallbacks: Web3Forms/Formspree, then mailto.
//   NEXT_PUBLIC_API_URL=http://localhost:4000
//   Web3Forms: NEXT_PUBLIC_FORM_ENDPOINT + NEXT_PUBLIC_FORM_ACCESS_KEY
const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? '').replace(/\/+$/, '');
const FORM_ENDPOINT = process.env.NEXT_PUBLIC_FORM_ENDPOINT ?? '';
const ACCESS_KEY = process.env.NEXT_PUBLIC_FORM_ACCESS_KEY ?? '';

const SERVICE_LABEL: Record<string, string> = Object.fromEntries(
  site.services.map((s) => [s.slug, s.title]),
);

export default function ContactForm() {
  const params = useSearchParams();
  const preset = params.get('service');

  const [values, setValues] = useState({
    name: '',
    email: '',
    subject: '',
    projectType: '',
    budget: '',
    message: '',
    company: '', // honeypot
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<Status>('idle');
  const [note, setNote] = useState('');

  // Deep link from a service card pre-fills type + subject.
  useEffect(() => {
    if (preset && SERVICE_LABEL[preset]) {
      setValues((v) => ({
        ...v,
        projectType: v.projectType || preset,
        subject: v.subject || SERVICE_LABEL[preset],
      }));
    }
  }, [preset]);

  const set =
    (k: keyof typeof values) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      const value = e.target.value;
      setValues((v) => {
        const next = { ...v, [k]: value };
        if (k === 'projectType' && SERVICE_LABEL[value] && !v.subject) {
          next.subject = SERVICE_LABEL[value];
        }
        return next;
      });
      setErrors((prev) => {
        if (!prev[k]) return prev;
        const next = { ...prev };
        delete next[k];
        return next;
      });
    };

  function validate() {
    const e: Record<string, string> = {};
    if (values.name.trim().length < 2) e.name = 'Enter your name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(values.email.trim()))
      e.email = 'Enter a valid email address.';
    if (values.subject.trim().length < 3) e.subject = 'Enter a subject.';
    if (values.message.trim().length < 20)
      e.message = 'Add a bit more detail — at least 20 characters.';
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function buildBody() {
    const typeLabel =
      (values.projectType && SERVICE_LABEL[values.projectType]) ||
      values.projectType ||
      'Not specified';
    return [
      `Name: ${values.name}`,
      `Email: ${values.email}`,
      `Project type: ${typeLabel}`,
      `Budget: ${values.budget || 'Not specified'}`,
      '',
      values.message,
    ].join('\n');
  }

  function openMailClient() {
    const subject = encodeURIComponent(values.subject || 'Project enquiry');
    const body = encodeURIComponent(buildBody());
    window.location.href = `mailto:${site.profile.email}?subject=${subject}&body=${body}`;
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;

    // Honeypot: real people never fill a hidden field. Pretend it worked.
    if (values.company.trim()) {
      setStatus('sent');
      return;
    }

    setStatus('sending');
    setNote('');

    const payload = {
      name: values.name,
      email: values.email,
      subject: values.subject,
      projectType: values.projectType,
      budget: values.budget,
      message: values.message,
      company: values.company,
    };

    try {
      // 1) Own backend-api (Prisma)
      if (API_URL) {
        const res = await fetch(`${API_URL}/api/contact`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          setStatus('error');
          setNote("Couldn't save that enquiry. Email me directly and it'll get through.");
          return;
        }
        setStatus('sent');
        setValues({
          name: '',
          email: '',
          subject: '',
          projectType: '',
          budget: '',
          message: '',
          company: '',
        });
        return;
      }

      // 2) Third-party form endpoint
      if (FORM_ENDPOINT) {
        const res = await fetch(FORM_ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            ...(ACCESS_KEY ? { access_key: ACCESS_KEY } : {}),
            name: values.name,
            email: values.email,
            subject: `[Portfolio] ${values.subject}`,
            message: buildBody(),
          }),
        });
        if (!res.ok) {
          setStatus('error');
          setNote("Couldn't send that. Email me directly and it'll get through.");
          return;
        }
        setStatus('sent');
        setValues({
          name: '',
          email: '',
          subject: '',
          projectType: '',
          budget: '',
          message: '',
          company: '',
        });
        return;
      }

      // 3) Mailto fallback
      setStatus('mailto');
      openMailClient();
    } catch {
      setStatus('mailto');
      setNote("Network hiccup — opening your email app instead.");
      openMailClient();
    }
  }

  if (status === 'sent') {
    return (
      <div className="card p-8 text-center sm:p-10">
        <span
          className="mx-auto grid h-12 w-12 place-items-center rounded-full text-white"
          style={{ background: 'var(--grad)' }}
        >
          <CheckIcon width={22} height={22} />
        </span>
        <h2 className="mt-5 text-xl">Message sent</h2>
        <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-muted">
          Thanks — it&apos;s in my inbox. I reply to everything within one working day, usually
          sooner.
        </p>
        <FlairButton
          type="button"
          variant="ghost"
          className="mt-7"
          onClick={() => setStatus('idle')}
        >
          Send another
        </FlairButton>
      </div>
    );
  }

  const field =
    'mt-2 w-full rounded-xl border bg-elev/60 px-4 py-3 text-sm outline-hidden backdrop-blur-sm transition-colors duration-200 placeholder:text-muted/60 focus:border-brand-500/60';

  return (
    <form onSubmit={onSubmit} noValidate className="card p-6 sm:p-8">
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="name" className="font-mono text-2xs uppercase tracking-[0.14em] text-muted">
            Your name
          </label>
          <input
            id="name"
            name="name"
            value={values.name}
            onChange={set('name')}
            autoComplete="name"
            aria-invalid={!!errors.name}
            aria-describedby={errors.name ? 'name-error' : undefined}
            className={field}
            placeholder="Jane Doe"
          />
          {errors.name && (
            <p id="name-error" className="mt-1.5 text-xs text-danger">
              {errors.name}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="email" className="font-mono text-2xs uppercase tracking-[0.14em] text-muted">
            Your email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            value={values.email}
            onChange={set('email')}
            autoComplete="email"
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? 'email-error' : undefined}
            className={field}
            placeholder="jane@company.com"
          />
          {errors.email && (
            <p id="email-error" className="mt-1.5 text-xs text-danger">
              {errors.email}
            </p>
          )}
        </div>
      </div>

      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="projectType" className="font-mono text-2xs uppercase tracking-[0.14em] text-muted">
            Project type
          </label>
          <select
            id="projectType"
            name="projectType"
            value={values.projectType}
            onChange={set('projectType')}
            className={field}
          >
            <option value="">Select a type</option>
            {site.services.map((s) => (
              <option key={s.slug} value={s.slug}>
                {s.title}
              </option>
            ))}
            <option value="other">Something else</option>
          </select>
        </div>
        <div>
          <label htmlFor="budget" className="font-mono text-2xs uppercase tracking-[0.14em] text-muted">
            Budget range <span className="normal-case tracking-normal opacity-70">(optional)</span>
          </label>
          <select
            id="budget"
            name="budget"
            value={values.budget}
            onChange={set('budget')}
            className={field}
          >
            <option value="">Prefer not to say</option>
            <option value="Under $1k">Under $1k</option>
            <option value="$1k–$5k">$1k–$5k</option>
            <option value="$5k–$15k">$5k–$15k</option>
            <option value="$15k+">$15k+</option>
            <option value="Not sure yet">Not sure yet</option>
          </select>
        </div>
      </div>

      <div className="mt-5">
        <label htmlFor="subject" className="font-mono text-2xs uppercase tracking-[0.14em] text-muted">
          Subject
        </label>
        <input
          id="subject"
          name="subject"
          value={values.subject}
          onChange={set('subject')}
          aria-invalid={!!errors.subject}
          aria-describedby={errors.subject ? 'subject-error' : undefined}
          className={field}
          placeholder="Next.js storefront rebuild"
        />
        {errors.subject && (
          <p id="subject-error" className="mt-1.5 text-xs text-danger">
            {errors.subject}
          </p>
        )}
      </div>

      <div className="mt-5">
        <label htmlFor="message" className="font-mono text-2xs uppercase tracking-[0.14em] text-muted">
          Project description
        </label>
        <textarea
          id="message"
          name="message"
          rows={6}
          value={values.message}
          onChange={set('message')}
          aria-invalid={!!errors.message}
          aria-describedby={errors.message ? 'message-error' : undefined}
          className={`${field} resize-y`}
          placeholder="What are you building, what's the deadline, and where is it stuck right now?"
        />
        {errors.message && (
          <p id="message-error" className="mt-1.5 text-xs text-danger">
            {errors.message}
          </p>
        )}
      </div>

      {/* Honeypot — hidden from people, irresistible to bots */}
      <div className="absolute h-0 w-0 overflow-hidden" aria-hidden="true">
        <label htmlFor="company">Company (leave blank)</label>
        <input
          id="company"
          name="company"
          tabIndex={-1}
          autoComplete="off"
          value={values.company}
          onChange={set('company')}
        />
      </div>

      <div className="mt-7 flex flex-wrap items-center gap-4">
        <FlairButton
          type="submit"
          variant="primary"
          disabled={status === 'sending'}
          className="disabled:opacity-60"
        >
          {status === 'sending' ? 'Sending…' : 'Send message'}
          {status !== 'sending' && <ArrowIcon width={17} height={17} />}
        </FlairButton>
        <a href={`mailto:${site.profile.email}`} className="text-sm text-muted transition-colors hover:text-body">
          or email {site.profile.email}
        </a>
      </div>

      <p aria-live="polite" className="sr-only">
        {status === 'sending' ? 'Sending your message' : note}
      </p>

      {note && status !== 'sending' && (
        <p className={`mt-4 text-sm ${status === 'error' ? 'text-danger' : 'text-muted'}`}>
          {note}
        </p>
      )}

      {status === 'mailto' && !note && (
        <p className="mt-4 text-sm text-muted">
          Your email app should have opened with the message ready to send.
        </p>
      )}
    </form>
  );
}
