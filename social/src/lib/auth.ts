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

export type SocialAuthor = {
  id: string;
  email: string;
  name: string | null;
  username: string | null;
  image: string | null;
};

export type SocialPost = {
  id: string;
  title: string | null;
  body: string;
  imageUrl: string | null;
  createdAt: string;
  updatedAt: string;
  author: SocialAuthor;
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
};

export type SocialComment = {
  id: string;
  body: string;
  createdAt: string;
  author: SocialAuthor;
};

const TOKEN_KEY = "social_auth_token";

export function apiBase(): string {
  return (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");
}

export function googleLoginUrl(): string {
  const base = apiBase();
  if (!base) return "#";
  return `${base}/v1/auth/google?level=social`;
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

export function displayName(
  user: Pick<AuthUser, "username" | "name" | "email" | "firstName" | "lastName">,
): string {
  return (
    user.username ||
    user.name ||
    [user.firstName, user.lastName].filter(Boolean).join(" ") ||
    user.email
  );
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
  headers.set("X-App-Level", "social");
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

  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(
      (data as { error?: string }).error || `Request failed (${res.status})`,
    );
  }
  return data;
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
