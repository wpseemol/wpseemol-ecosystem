"use client";

import { useState, type FormEvent } from "react";
import { useAuth } from "./AuthProvider";
import {
    SOCIAL_FIELDS,
    updateProfile,
    type SocialKey,
    type SocialLinks,
} from "@/lib/auth";

const INPUT =
    "mt-2 w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none focus:border-brand-500";

function cleanPhone(v: string) {
    return v.replace(/[\s\-().]/g, "");
}

function phoneError(v: string): string | null {
    const p = cleanPhone(v);
    if (!p) return null;
    return /^\+[1-9]\d{6,14}$/.test(p)
        ? null
        : "Use international format, e.g. +8801712345678.";
}

function linkError(v: string): string | null {
    const s = v.trim();
    if (!s) return null;
    try {
        const u = new URL(s);
        return u.protocol === "https:" || u.protocol === "http:"
            ? null
            : "Use a link starting with https://";
    } catch {
        return "Enter a full link starting with https://";
    }
}

/** WhatsApp number + social profile links (shared across every wpseemol app). */
export function ContactLinksForm() {
    const { user, setUser } = useAuth();
    const [whatsapp, setWhatsapp] = useState(user?.whatsapp ?? "");
    const [links, setLinks] = useState<SocialLinks>(user?.socialLinks ?? {});
    const [saving, setSaving] = useState(false);
    const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

    if (!user) return null;

    const waError = phoneError(whatsapp);
    const errors = Object.fromEntries(
        SOCIAL_FIELDS.map((f) => [f.key, linkError(links[f.key] ?? "")]),
    ) as Record<SocialKey, string | null>;
    const invalid = Boolean(waError) || Object.values(errors).some(Boolean);

    async function onSubmit(e: FormEvent) {
        e.preventDefault();
        if (invalid) return;
        setSaving(true);
        setStatus(null);
        try {
            const socialLinks: SocialLinks = {};
            for (const f of SOCIAL_FIELDS) {
                const v = links[f.key]?.trim();
                if (v) socialLinks[f.key] = v;
            }
            const next = await updateProfile({
                whatsapp: cleanPhone(whatsapp) || null,
                socialLinks,
            });
            setUser(next);
            setStatus({ ok: true, text: "Contact & social links saved." });
        } catch (err) {
            setStatus({
                ok: false,
                text: err instanceof Error ? err.message : "Could not save.",
            });
        } finally {
            setSaving(false);
        }
    }

    return (
        <form
            onSubmit={onSubmit}
            className="space-y-5 rounded-2xl border border-line bg-elev p-5 sm:p-6"
        >
            <div>
                <h2 className="font-display text-xl font-bold">Contact &amp; social</h2>
                <p className="mt-1 text-sm text-muted">
                    Optional. Saved to your wpseemol account and used across every
                    wpseemol app.
                </p>
            </div>

            <label className="block">
                <span className="text-sm font-medium">WhatsApp number</span>
                <input
                    type="tel"
                    inputMode="tel"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="+8801712345678"
                    maxLength={24}
                    autoComplete="tel"
                    className={`${INPUT} ${waError ? "border-danger" : ""}`}
                    aria-invalid={Boolean(waError)}
                />
                <span className={`mt-1.5 block text-xs ${waError ? "text-danger" : "text-muted"}`}>
                    {waError || "With country code, e.g. +880 for Bangladesh."}
                </span>
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
                {SOCIAL_FIELDS.map((f) => (
                    <label key={f.key} className="block">
                        <span className="text-sm font-medium">{f.label}</span>
                        <input
                            type="url"
                            inputMode="url"
                            value={links[f.key] ?? ""}
                            onChange={(e) =>
                                setLinks((l) => ({ ...l, [f.key]: e.target.value }))
                            }
                            placeholder={f.placeholder}
                            maxLength={300}
                            className={`${INPUT} ${errors[f.key] ? "border-danger" : ""}`}
                            aria-invalid={Boolean(errors[f.key])}
                        />
                        {errors[f.key] ? (
                            <span className="mt-1.5 block text-xs text-danger" role="alert">
                                {errors[f.key]}
                            </span>
                        ) : null}
                    </label>
                ))}
            </div>

            {status ? (
                <p
                    role="status"
                    className={`rounded-xl px-3 py-2 text-sm ${
                        status.ok
                            ? "border border-brand-500/30 bg-brand-500/5"
                            : "border border-danger/30 bg-danger/10 text-danger"
                    }`}
                >
                    {status.text}
                </p>
            ) : null}

            <button
                type="submit"
                disabled={saving || invalid}
                className="h-12 w-full rounded-xl bg-brand-600 px-6 text-sm font-semibold text-white transition-opacity disabled:opacity-60 sm:w-auto"
            >
                {saving ? "Saving…" : "Save contact & social"}
            </button>
        </form>
    );
}
