"use client";

import { useState, type FormEvent } from "react";
import { updateProfile, type AuthUser } from "@/lib/auth";
import { cn } from "@/lib/utils";

const PHONE_RE = /^\+[1-9]\d{6,14}$/;

/** Same rules as backend-api `PATCH /v1/auth/profile`. */
function phoneError(raw: string): string | null {
  const v = raw.replace(/[\s\-().]/g, "");
  if (!v) return null;
  return PHONE_RE.test(v) ? null : "Use international format, e.g. +8801712345678.";
}

function birthDateError(v: string): string | null {
  if (!v) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return "Use a date like 1998-04-21.";
  const d = new Date(`${v}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v) return "That date doesn't exist.";
  const age = (Date.now() - d.getTime()) / (365.25 * 24 * 3600 * 1000);
  return age >= 5 && age <= 120 ? null : "Enter a real date of birth (age 5–120).";
}

function Visibility({
  id,
  checked,
  onChange,
  label,
}: {
  id: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      id={id}
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        "inline-flex h-9 shrink-0 items-center gap-2 rounded-xl border px-3 text-xs font-semibold transition-colors",
        checked ? "border-signal/50 bg-signal/10 text-signal" : "border-line bg-surface text-body",
      )}
    >
      <span
        className={cn(
          "relative h-4 w-7 rounded-full transition-colors",
          checked ? "bg-signal" : "bg-[color-mix(in_srgb,var(--c-text)_25%,transparent)]",
        )}
        aria-hidden
      >
        <span
          className={cn(
            "absolute top-0.5 left-0.5 size-3 rounded-full bg-white transition-transform",
            checked && "translate-x-3",
          )}
        />
      </span>
      {checked ? "Public" : "Hidden"}
    </button>
  );
}

export function PrivacyForm({ user, onSaved }: { user: AuthUser; onSaved: (u: AuthUser) => void }) {
  const [emailPublic, setEmailPublic] = useState(Boolean(user.emailPublic));
  const [phone, setPhone] = useState(user.phone ?? "");
  const [phonePublic, setPhonePublic] = useState(Boolean(user.phonePublic));
  const [birthDate, setBirthDate] = useState(user.birthDate ?? "");
  const [birthDatePublic, setBirthDatePublic] = useState(Boolean(user.birthDatePublic));
  const [errors, setErrors] = useState<{ phone?: string | null; birthDate?: string | null }>({});
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  const today = new Date().toISOString().slice(0, 10);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const next = { phone: phoneError(phone), birthDate: birthDateError(birthDate) };
    setErrors(next);
    if (next.phone || next.birthDate) return;
    setSaving(true);
    setStatus(null);
    try {
      const saved = await updateProfile({
        emailPublic,
        phone: phone.replace(/[\s\-().]/g, "") || null,
        phonePublic,
        birthDate: birthDate || null,
        birthDatePublic,
      });
      onSaved(saved);
      setPhone(saved.phone ?? "");
      setStatus({ ok: true, text: "Privacy settings saved." });
    } catch (err) {
      setStatus({ ok: false, text: err instanceof Error ? err.message : "Could not save." });
    } finally {
      setSaving(false);
    }
  }

  const row = "flex flex-col gap-3 rounded-xl border border-line bg-surface p-4 sm:flex-row sm:items-start sm:justify-between";
  const input =
    "mt-1.5 w-full rounded-xl border border-line bg-elev px-3.5 py-2.5 text-base text-body outline-none focus:border-brand-400 aria-invalid:border-danger sm:text-sm";

  return (
    <form noValidate onSubmit={(e) => void onSubmit(e)} className="space-y-5 rounded-2xl border border-line bg-elev p-5 sm:p-6">
      <div>
        <h2 className="font-display text-xl font-bold">Privacy &amp; contact</h2>
        <p className="mt-1 text-sm text-body/80">
          Choose what other players see on your profile. Everything here is hidden until you make it public.
        </p>
      </div>

      <div className={row}>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-body">Email</p>
          <p className="mt-0.5 truncate text-sm text-body/80">{user.email}</p>
          <p className="mt-1 text-xs text-body/60">Always private to you unless you switch it on.</p>
        </div>
        <Visibility id="email-public" checked={emailPublic} onChange={setEmailPublic} label="Show email on my profile" />
      </div>

      <div className={row}>
        <label className="block min-w-0 flex-1" htmlFor="phone">
          <span className="text-sm font-semibold text-body">Phone number</span>
          <input
            id="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            maxLength={22}
            placeholder="+8801712345678"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            aria-invalid={Boolean(errors.phone)}
            aria-describedby={errors.phone ? "phone-error" : undefined}
            className={input}
          />
          {errors.phone ? (
            <span id="phone-error" className="mt-1.5 block text-xs text-danger">
              {errors.phone}
            </span>
          ) : (
            <span className="mt-1.5 block text-xs text-body/60">International format with country code.</span>
          )}
        </label>
        <Visibility id="phone-public" checked={phonePublic} onChange={setPhonePublic} label="Show phone on my profile" />
      </div>

      <div className={row}>
        <label className="block min-w-0 flex-1" htmlFor="birth-date">
          <span className="text-sm font-semibold text-body">Date of birth</span>
          <input
            id="birth-date"
            type="date"
            max={today}
            min="1900-01-01"
            value={birthDate}
            onChange={(e) => setBirthDate(e.target.value)}
            aria-invalid={Boolean(errors.birthDate)}
            aria-describedby={errors.birthDate ? "birth-error" : undefined}
            className={input}
          />
          {errors.birthDate ? (
            <span id="birth-error" className="mt-1.5 block text-xs text-danger">
              {errors.birthDate}
            </span>
          ) : (
            <span className="mt-1.5 block text-xs text-body/60">
              {user.birthDate ? "Filled from Google or by you — edit anytime." : "Google shares it at sign-in when allowed; otherwise add it here."}
            </span>
          )}
        </label>
        <Visibility id="birth-public" checked={birthDatePublic} onChange={setBirthDatePublic} label="Show birthday on my profile" />
      </div>

      {status ? (
        <p role="status" className={cn("text-sm", status.ok ? "text-signal" : "text-danger")}>
          {status.text}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={saving}
        className="h-11 rounded-xl bg-brand-500 px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-600 disabled:opacity-60"
      >
        {saving ? "Saving…" : "Save privacy"}
      </button>
    </form>
  );
}
