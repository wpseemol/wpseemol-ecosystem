import { apiFetch } from "@/lib/auth";

const SW_URL = "/push-sw.js";
const DISMISS_KEY = "ttt-push-dismissed-at";
/** "Not now" hides the prompt for this long. */
const DISMISS_MS = 7 * 24 * 3600 * 1000;

export type PushState = "unsupported" | "denied" | "default" | "granted";

export function pushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    window.isSecureContext &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export function pushState(): PushState {
  if (!pushSupported()) return "unsupported";
  return Notification.permission as PushState;
}

export function promptDismissedRecently(): boolean {
  try {
    const at = Number(localStorage.getItem(DISMISS_KEY) || 0);
    return Date.now() - at < DISMISS_MS;
  } catch {
    return false;
  }
}

export function dismissPrompt() {
  try {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
  } catch {
    /* private mode */
  }
}

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function registration(): Promise<ServiceWorkerRegistration> {
  const existing = await navigator.serviceWorker.getRegistration(SW_URL);
  if (existing) return existing;
  await navigator.serviceWorker.register(SW_URL, { scope: "/" });
  return navigator.serviceWorker.ready;
}

/** Subscribe this browser and save it for the signed-in user. Call after permission is granted. */
export async function subscribePush(): Promise<boolean> {
  if (pushState() !== "granted") return false;
  const { enabled, publicKey } = await apiFetch<{ enabled: boolean; publicKey: string | null }>(
    "/v1/push/public-key",
  );
  if (!enabled || !publicKey) return false;
  const reg = await registration();
  const key = urlBase64ToUint8Array(publicKey);
  let sub = await reg.pushManager.getSubscription();
  if (sub) {
    const current = sub.options.applicationServerKey;
    const same =
      current && new Uint8Array(current).every((b, i) => b === key[i]) && current.byteLength === key.length;
    if (!same) {
      await sub.unsubscribe();
      sub = null;
    }
  }
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  const json = sub.toJSON();
  await apiFetch("/v1/push/subscribe", {
    method: "POST",
    body: JSON.stringify({ endpoint: json.endpoint, keys: json.keys }),
  });
  return true;
}

/** Ask the browser for permission (must run from a click), then subscribe. */
export async function enablePush(): Promise<PushState> {
  if (!pushSupported()) return "unsupported";
  const result = await Notification.requestPermission();
  if (result === "granted") await subscribePush();
  return result as PushState;
}

/** Stop pushes on this device (logout / toggle off). Needs the session, so call before logging out. */
export async function disablePush(): Promise<void> {
  if (!pushSupported()) return;
  const reg = await navigator.serviceWorker.getRegistration(SW_URL);
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  try {
    await apiFetch("/v1/push/unsubscribe", { method: "POST", body: JSON.stringify({ endpoint: sub.endpoint }) });
  } catch {
    /* session may already be gone */
  }
  await sub.unsubscribe().catch(() => {});
}

export async function sendTestPush(): Promise<number> {
  const data = await apiFetch<{ sent: number }>("/v1/push/test", { method: "POST" });
  return data.sent;
}
