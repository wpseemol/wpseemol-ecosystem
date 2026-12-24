import { sendFormWithProgress, type UploadProgressHandler } from "@/lib/upload-with-progress";

export type AuthUser = {
  id: string;
  email: string;
  name: string | null;
  firstName: string | null;
  middleName: string | null;
  lastName: string | null;
  username: string | null;
  role: "user" | "admin";
  image: string | null;
  googleImageUrl: string | null;
  imageUrl: string | null;
  createdAt: string;
};

const TOKEN_KEY = "photoshop_auth_token";

export function apiBase(): string {
  return (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");
}

/** wpSketch shares the wpseemol level; `app=sketch` makes Google return here, not to the portfolio. */
export function googleLoginUrl(): string {
  const base = apiBase();
  if (!base) return "#";
  return `${base}/v1/auth/google?level=wpseemol&app=sketch`;
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

export function displayName(user: AuthUser): string {
  const full = [user.firstName, user.middleName, user.lastName]
    .map((p) => (p || "").trim())
    .filter(Boolean)
    .join(" ");
  return user.username || full || user.name || user.email;
}

export function avatarSrc(user: AuthUser): string | null {
  return user.image || user.imageUrl || user.googleImageUrl || null;
}

function apiHeaders(init?: HeadersInit): Headers {
  const headers = new Headers(init);
  headers.set("Accept", "application/json");
  headers.set("X-App-Level", "wpseemol");
  const publicKey = process.env.NEXT_PUBLIC_API_PUBLIC_KEY?.trim();
  if (publicKey) headers.set("X-Api-Public-Key", publicKey);
  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return headers;
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const base = apiBase();
  if (!base) throw new Error("NEXT_PUBLIC_API_URL is not set");

  const headers = apiHeaders(init.headers);
  const isForm =
    typeof FormData !== "undefined" && init.body instanceof FormData;
  if (init.body && !isForm && !headers.has("Content-Type")) {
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

/** Binary GET (e.g. a gzip project file); errors still come back as JSON. */
export async function apiFetchBytes(path: string): Promise<ArrayBuffer> {
  const base = apiBase();
  if (!base) throw new Error("NEXT_PUBLIC_API_URL is not set");
  const res = await fetch(`${base}${path}`, {
    headers: apiHeaders(),
    credentials: "include",
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return res.arrayBuffer();
}

/** Multipart upload with real progress (XMLHttpRequest). */
export function uploadForm<T>(
  path: string,
  form: FormData,
  opts: { method?: string; onProgress?: UploadProgressHandler } = {},
): Promise<T> {
  const base = apiBase();
  if (!base) return Promise.reject(new Error("NEXT_PUBLIC_API_URL is not set"));
  return sendFormWithProgress<T>(`${base}${path}`, form, {
    headers: apiHeaders(),
    method: opts.method,
    onProgress: opts.onProgress,
  });
}

export async function fetchMe(): Promise<AuthUser | null> {
  try {
    const data = await apiFetch<{ ok: boolean; user: AuthUser }>("/v1/auth/me");
    return data.user;
  } catch {
    return null;
  }
}

export async function logout(): Promise<void> {
  try {
    await apiFetch("/v1/auth/logout", { method: "POST" });
  } catch {
    /* ignore */
  }
  clearToken();
}
