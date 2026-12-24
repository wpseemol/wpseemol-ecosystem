"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/auth";
import { disablePush, enablePush, pushState, sendTestPush, type PushState } from "@/lib/push";
import { cn } from "@/lib/utils";

/** Account → Privacy: turn browser notifications on/off for this device. */
export function PushSettings() {
  const [state, setState] = useState<PushState | null>(null);
  const [onHere, setOnHere] = useState(false);
  const [devices, setDevices] = useState(0);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  const refresh = useCallback(async () => {
    const s = pushState();
    setState(s);
    if (s === "unsupported") return;
    const reg = await navigator.serviceWorker.getRegistration("/push-sw.js");
    setOnHere(s === "granted" && Boolean(await reg?.pushManager.getSubscription()));
    try {
      const data = await apiFetch<{ devices: number }>("/v1/push/status");
      setDevices(data.devices);
    } catch {
      /* offline */
    }
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => void refresh(), 0);
    return () => window.clearTimeout(id);
  }, [refresh]);

  async function toggle() {
    setBusy(true);
    setStatus(null);
    try {
      if (onHere) {
        await disablePush();
        setStatus({ ok: true, text: "Notifications are off on this device." });
      } else {
        const result = await enablePush();
        setStatus(
          result === "granted"
            ? { ok: true, text: "Notifications are on for this device." }
            : result === "denied"
              ? { ok: false, text: "Your browser blocks notifications for this site. Allow them from the lock icon in the address bar." }
              : { ok: false, text: "Permission wasn't granted." },
        );
      }
    } catch (err) {
      setStatus({ ok: false, text: err instanceof Error ? err.message : "Something went wrong." });
    } finally {
      setBusy(false);
      void refresh();
    }
  }

  async function test() {
    setBusy(true);
    setStatus(null);
    try {
      const sent = await sendTestPush();
      setStatus(sent ? { ok: true, text: "Test sent — check your notifications." } : { ok: false, text: "No device received it." });
    } catch (err) {
      setStatus({ ok: false, text: err instanceof Error ? err.message : "Couldn't send a test." });
    } finally {
      setBusy(false);
    }
  }

  if (state === null) return null;

  return (
    <section className="rounded-card border border-line bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="font-display text-xl font-bold">Push notifications</h2>
          <p className="mt-1 text-sm text-body">
            {state === "unsupported"
              ? "This browser can't receive push notifications. On iPhone, add the site to your Home Screen first."
              : "Friend requests and accepted invites pop up on this device, even when the tab is closed."}
          </p>
          {devices > 0 ? (
            <p className="mt-1 text-xs text-body">
              On for {devices} {devices === 1 ? "device" : "devices"}.
            </p>
          ) : null}
        </div>
        {state !== "unsupported" ? (
          <div className="flex gap-2">
            {onHere ? (
              <button
                type="button"
                onClick={() => void test()}
                disabled={busy}
                className="h-10 rounded-xl border border-line bg-elev px-4 text-sm font-semibold text-body transition-colors hover:border-brand-500/50 disabled:opacity-60"
              >
                Send test
              </button>
            ) : null}
            <button
              type="button"
              role="switch"
              aria-checked={onHere}
              onClick={() => void toggle()}
              disabled={busy}
              className={cn(
                "h-10 rounded-xl px-4 text-sm font-semibold transition-colors disabled:opacity-60",
                onHere
                  ? "border border-signal/50 bg-signal/10 text-signal"
                  : "bg-brand-500 text-white hover:bg-brand-600",
              )}
            >
              {busy ? "Please wait…" : onHere ? "On · turn off" : "Turn on"}
            </button>
          </div>
        ) : null}
      </div>
      {status ? (
        <p role="status" className={cn("mt-3 text-sm", status.ok ? "text-signal" : "text-danger")}>
          {status.text}
        </p>
      ) : null}
    </section>
  );
}
