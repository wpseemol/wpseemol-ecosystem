import {
  sendFormWithProgress,
  type UploadProgressHandler,
} from "@/lib/upload-with-progress";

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
  emailPublic?: boolean;
  phone?: string | null;
  phonePublic?: boolean;
  /** YYYY-MM-DD */
  birthDate?: string | null;
  birthDatePublic?: boolean;
  createdAt: string;
};

export type PersonCard = {
  id: string;
  name: string | null;
  firstName: string | null;
  middleName: string | null;
  lastName: string | null;
  username: string | null;
  image: string | null;
  imageUrl: string | null;
  googleImageUrl: string | null;
};

const TOKEN_KEY = "sudoku_auth_token";

export function apiBase(): string {
  return (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");
}

export function googleLoginUrl(
  level: "sudoku" | "wpseemol" | "locate" | "tictactoe" = "sudoku",
): string {
  const base = apiBase();
  if (!base) return "#";
  return `${base}/v1/auth/google?level=${level}`;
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

export function displayName(user: Partial<AuthUser | PersonCard>): string {
  const full = [user.firstName, user.middleName, user.lastName]
    .map((p) => (p || "").trim())
    .filter(Boolean)
    .join(" ");
  return (
    user.username ||
    full ||
    user.name ||
    ("email" in user ? user.email : null) ||
    "Player"
  );
}

export class ApiError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

/** Messenger / Facebook / Instagram / LINE web views — Google blocks OAuth there. */
export function detectInAppBrowser(): "android" | "other" | null {
  if (typeof navigator === "undefined") return null;
  const ua = navigator.userAgent;
  if (!/FBAN|FBAV|FB_IAB|FBIOS|Messenger|Instagram|Line\//i.test(ua)) return null;
  return /Android/i.test(ua) ? "android" : "other";
}

/** Short label for header chip — prefer first name. */
export function headerFirstName(user: Partial<AuthUser>): string {
  const first = (user.firstName || "").trim();
  if (first) return first;
  const fromName = (user.name || "").trim().split(/\s+/)[0];
  if (fromName) return fromName;
  if (user.username) return user.username;
  const local = (user.email || "").split("@")[0] || "";
  return local || "Player";
}

/** Best available avatar URL from auth payload. */
export function avatarSrc(user: Partial<AuthUser | PersonCard>): string | null {
  return user.image || user.imageUrl || user.googleImageUrl || null;
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const base = apiBase();
  if (!base) throw new Error("NEXT_PUBLIC_API_URL is not set");

  const token = getToken();
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  headers.set("X-App-Level", "sudoku");
  const publicKey = process.env.NEXT_PUBLIC_API_PUBLIC_KEY?.trim();
  if (publicKey) headers.set("X-Api-Public-Key", publicKey);
  if (token) headers.set("Authorization", `Bearer ${token}`);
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

  const data = (await res.json().catch(() => ({}))) as T & {
    error?: string;
  };
  if (!res.ok) {
    const msg = (data as { error?: string }).error;
    if (msg) throw new ApiError(msg, res.status);
    if (res.status >= 500) {
      throw new ApiError(`Server error (${res.status}). Try again shortly.`, res.status);
    }
    throw new ApiError(`Request failed (${res.status})`, res.status);
  }
  return data;
}

export async function fetchMe(): Promise<AuthUser | null> {
  try {
    const data = await apiFetch<{ ok: boolean; user: AuthUser }>("/v1/auth/me");
    return data.user;
  } catch (err) {
    // Drop a stale/revoked Bearer token (e.g. after logging out on wpseemol) and re-check the ecosystem cookie
    if (err instanceof ApiError && err.status === 401 && getToken()) {
      clearToken();
      try {
        const retry = await apiFetch<{ ok: boolean; user: AuthUser }>("/v1/auth/me");
        return retry.user;
      } catch {
        return null;
      }
    }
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

export async function updateProfile(input: {
  username?: string | null;
  firstName?: string;
  middleName?: string | null;
  lastName?: string;
  imageUrl?: string | null;
  emailPublic?: boolean;
  phone?: string | null;
  phonePublic?: boolean;
  birthDate?: string | null;
  birthDatePublic?: boolean;
}): Promise<AuthUser> {
  const data = await apiFetch<{ ok: true; user: AuthUser }>(
    "/v1/auth/profile",
    { method: "PATCH", body: JSON.stringify(input) },
  );
  return data.user;
}

/** Multipart POST with real upload progress (avatar). */
export function uploadForm<T>(
  path: string,
  form: FormData,
  onProgress?: UploadProgressHandler,
): Promise<T> {
  const base = apiBase();
  if (!base) return Promise.reject(new Error("NEXT_PUBLIC_API_URL is not set"));
  const headers = new Headers({ Accept: "application/json", "X-App-Level": "sudoku" });
  const publicKey = process.env.NEXT_PUBLIC_API_PUBLIC_KEY?.trim();
  if (publicKey) headers.set("X-Api-Public-Key", publicKey);
  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return sendFormWithProgress<T>(`${base}${path}`, form, { headers, onProgress });
}

export async function uploadAvatar(
  file: File,
  onProgress?: UploadProgressHandler,
): Promise<{ url: string; user: AuthUser }> {
  const form = new FormData();
  form.append("file", file);
  const data = await uploadForm<{
    ok: true;
    url: string;
    user: AuthUser;
  }>("/v1/uploads/avatar", form, onProgress);
  return { url: data.url, user: data.user };
}
