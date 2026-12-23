export type AuthUser = {
  id: string;
  email: string;
  name: string | null;
  username: string | null;
  role: "user" | "admin";
  image: string | null;
  createdAt: string;
};

const TOKEN_KEY = "admin_auth_token";

export function apiBase(): string {
  return (import.meta.env.VITE_API_URL ?? "").replace(/\/+$/, "");
}

export function googleLoginUrl(): string {
  const base = apiBase();
  if (!base) return "#";
  return `${base}/v1/auth/google?level=admin`;
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const base = apiBase();
  if (!base) throw new Error("VITE_API_URL is not set");

  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  headers.set("X-App-Level", "admin");
  const publicKey = import.meta.env.VITE_API_PUBLIC_KEY?.trim();
  if (publicKey) headers.set("X-Api-Public-Key", publicKey);
  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${base}${path}`, {
    ...init,
    headers,
    credentials: "include",
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

/** Poster / banner image for an ad → backend `ad-images` folder (admin only). */
export async function uploadAdImage(file: File): Promise<string> {
  const form = new FormData();
  form.append("file", file);
  const data = await apiFetch<{ url: string }>("/v1/admin-dashboard/ads/image", { method: "POST", body: form });
  return data.url;
}

export async function fetchMe(): Promise<AuthUser | null> {
  try {
    const data = await apiFetch<{ user: AuthUser }>("/v1/auth/me");
    return data.user;
  } catch {
    return null;
  }
}

export async function logout() {
  try {
    await apiFetch("/v1/auth/logout", { method: "POST" });
  } catch {
    /* ignore */
  }
  clearToken();
}
