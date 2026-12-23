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
  /** `user` | `admin` — extend later on the API */
  role: "user" | "admin";
  image: string | null;
  googleImageUrl: string | null;
  imageUrl: string | null;
  /** International format, e.g. +8801712345678 */
  whatsapp?: string | null;
  socialLinks?: SocialLinks;
  createdAt: string;
};

export const SOCIAL_FIELDS = [
  { key: "facebook", label: "Facebook", placeholder: "https://facebook.com/you" },
  { key: "instagram", label: "Instagram", placeholder: "https://instagram.com/you" },
  { key: "x", label: "X (Twitter)", placeholder: "https://x.com/you" },
  { key: "linkedin", label: "LinkedIn", placeholder: "https://linkedin.com/in/you" },
  { key: "github", label: "GitHub", placeholder: "https://github.com/you" },
  { key: "youtube", label: "YouTube", placeholder: "https://youtube.com/@you" },
  { key: "tiktok", label: "TikTok", placeholder: "https://tiktok.com/@you" },
  { key: "website", label: "Website", placeholder: "https://your-site.com" },
] as const;

export type SocialKey = (typeof SOCIAL_FIELDS)[number]["key"];
export type SocialLinks = Partial<Record<SocialKey, string>>;

const TOKEN_KEY = "wpseemol_auth_token";

export function apiBase(): string {
  return (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");
}

export function googleLoginUrl(level: "wpseemol" | "locate" = "wpseemol"): string {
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

export function displayName(user: AuthUser): string {
  const full = [user.firstName, user.middleName, user.lastName]
    .map((p) => (p || "").trim())
    .filter(Boolean)
    .join(" ");
  return user.username || full || user.name || user.email;
}

/** Header chip label + letter-avatar source — prefer first name. */
export function headerFirstName(user: AuthUser): string {
  const first = (user.firstName || "").trim();
  if (first) return first;
  const fromFull = (user.name || "").trim().split(/\s+/).find(Boolean);
  if (fromFull) return fromFull;
  const username = (user.username || "").trim();
  if (username) return username;
  const email = user.email || "";
  if (email.includes("@")) return email.slice(0, email.indexOf("@"));
  return email || "Account";
}

async function authFetch<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const base = apiBase();
  if (!base) throw new Error("NEXT_PUBLIC_API_URL is not set");

  const token = getToken();
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  headers.set("X-App-Level", "wpseemol");
  const publicKey = process.env.NEXT_PUBLIC_API_PUBLIC_KEY?.trim();
  if (publicKey) headers.set("X-Api-Public-Key", publicKey);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const isForm = typeof FormData !== "undefined" && init.body instanceof FormData;
  if (init.body && !isForm && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${base}${path}`, {
    ...init,
    headers,
    credentials: "include",
  });
  const data = (await res.json().catch(() => ({}))) as T & {
    ok?: boolean;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}


/** Multipart POST with real upload progress (avatar, place photos). */
export function uploadForm<T>(
  path: string,
  form: FormData,
  onProgress?: UploadProgressHandler,
): Promise<T> {
  const base = apiBase();
  if (!base) return Promise.reject(new Error("NEXT_PUBLIC_API_URL is not set"));
  const headers = new Headers({ Accept: "application/json", "X-App-Level": "wpseemol" });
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
    folder?: string;
  }>("/v1/uploads/user-images", form, onProgress);
  return { url: data.url, user: data.user };
}

export async function fetchMe(): Promise<{ user: AuthUser; level: string }> {
  const data = await authFetch<{ ok: true; user: AuthUser; level: string }>(
    "/v1/auth/me",
  );
  return { user: data.user, level: data.level };
}

export async function updateProfile(input: {
  username?: string | null;
  firstName?: string;
  middleName?: string | null;
  lastName?: string;
  imageUrl?: string | null;
  whatsapp?: string | null;
  socialLinks?: SocialLinks | null;
}): Promise<AuthUser> {
  const data = await authFetch<{ ok: true; user: AuthUser }>(
    "/v1/auth/profile",
    { method: "PATCH", body: JSON.stringify(input) },
  );
  return data.user;
}

export async function logoutRemote(): Promise<void> {
  // Always hit the API (cookie-only sessions have no local token).
  try {
    await authFetch("/v1/auth/logout", { method: "POST" });
  } catch {
    // still clear local session
  }
}
