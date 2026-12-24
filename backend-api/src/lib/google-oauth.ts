export type GoogleProfile = {
  id: string;
  email: string;
  name: string | null;
  picture: string | null;
  emailVerified: boolean;
  /** YYYY-MM-DD — only when the birthday scope is on and Google shares a full date */
  birthDate: string | null;
};

const BIRTHDAY_SCOPE = "https://www.googleapis.com/auth/user.birthday.read";

/**
 * Birthday is a sensitive Google scope: enable the People API and add the scope
 * on the OAuth consent screen (Google verifies it for production) before
 * setting GOOGLE_BIRTHDAY_SCOPE=true.
 */
export function googleBirthdayEnabled(): boolean {
  return process.env.GOOGLE_BIRTHDAY_SCOPE?.trim().toLowerCase() === "true";
}

/** Best effort: a missing / partial (no year) birthday or an API error just yields null. */
async function fetchGoogleBirthday(accessToken: string): Promise<string | null> {
  try {
    const res = await fetch(
      "https://people.googleapis.com/v1/people/me?personFields=birthdays",
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      birthdays?: { metadata?: { primary?: boolean }; date?: { year?: number; month?: number; day?: number } }[];
    };
    const list = data.birthdays ?? [];
    const pick = list.find((b) => b.metadata?.primary && b.date?.year) ?? list.find((b) => b.date?.year);
    const d = pick?.date;
    if (!d?.year || !d.month || !d.day) return null;
    const iso = `${String(d.year).padStart(4, "0")}-${String(d.month).padStart(2, "0")}-${String(d.day).padStart(2, "0")}`;
    const date = new Date(`${iso}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== iso) return null;
    const age = (Date.now() - date.getTime()) / (365.25 * 24 * 3600 * 1000);
    return age >= 5 && age <= 120 ? iso : null;
  } catch {
    return null;
  }
}

function requireEnv(name: string): string {
  const v = process.env[name]?.trim();
  if (!v) throw new Error(`${name} is missing in backend-api/.env`);
  return v;
}

export function googleConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() &&
      process.env.GOOGLE_CLIENT_SECRET?.trim() &&
      process.env.GOOGLE_REDIRECT_URI?.trim(),
  );
}

export function googleAuthUrl(state: string): string {
  const clientId = requireEnv("GOOGLE_CLIENT_ID");
  const redirectUri = requireEnv("GOOGLE_REDIRECT_URI");
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: googleBirthdayEnabled() ? `openid email profile ${BIRTHDAY_SCOPE}` : "openid email profile",
    access_type: "online",
    prompt: "select_account",
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

export async function exchangeGoogleCode(code: string): Promise<GoogleProfile> {
  const clientId = requireEnv("GOOGLE_CLIENT_ID");
  const clientSecret = requireEnv("GOOGLE_CLIENT_SECRET");
  const redirectUri = requireEnv("GOOGLE_REDIRECT_URI");

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });

  if (!tokenRes.ok) {
    const text = await tokenRes.text();
    throw new Error(`Google token exchange failed: ${text}`);
  }

  const tokenJson = (await tokenRes.json()) as {
    access_token?: string;
  };
  if (!tokenJson.access_token) {
    throw new Error("Google token response missing access_token");
  }

  const profileRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
    headers: { Authorization: `Bearer ${tokenJson.access_token}` },
  });

  if (!profileRes.ok) {
    const text = await profileRes.text();
    throw new Error(`Google userinfo failed: ${text}`);
  }

  const profile = (await profileRes.json()) as {
    id?: string;
    email?: string;
    name?: string;
    picture?: string;
    verified_email?: boolean;
  };

  if (!profile.id || !profile.email) {
    throw new Error("Google profile missing id/email");
  }

  return {
    birthDate: googleBirthdayEnabled() ? await fetchGoogleBirthday(tokenJson.access_token) : null,
    id: profile.id,
    email: profile.email.toLowerCase(),
    name: profile.name?.trim() || null,
    picture: profile.picture?.trim() || null,
    emailVerified: Boolean(profile.verified_email),
  };
}

export type FrontendLevel =
  | "locate"
  | "wpseemol"
  | "tictactoe"
  | "admin"
  | "social"
  | "sudoku";

/** Default (wpseemol) — kept for call sites that do not know level yet. */
export function frontendRedirectBase(): string {
  return frontendRedirectBaseForLevel("wpseemol");
}

/** A level, or a return app that borrows a level (wpSketch uses `wpseemol`). */
export type FrontendTarget = FrontendLevel | "sketch";

/** OAuth success/error redirects must land on the app that started login. */
export function frontendRedirectBaseForLevel(level: FrontendTarget): string {
  if (level === "sketch") {
    return (
      process.env.FRONTEND_SKETCH_URL?.trim() || "http://localhost:3005"
    ).replace(/\/+$/, "");
  }
  if (level === "locate") {
    return (
      process.env.FRONTEND_LOCATE_URL?.trim() ||
      "http://localhost:3001"
    ).replace(/\/+$/, "");
  }
  if (level === "tictactoe") {
    return (
      process.env.FRONTEND_TICTACTOE_URL?.trim() ||
      "http://localhost:3002"
    ).replace(/\/+$/, "");
  }
  if (level === "admin") {
    return (
      process.env.FRONTEND_ADMIN_URL?.trim() || "http://localhost:3003"
    ).replace(/\/+$/, "");
  }
  if (level === "social") {
    return (
      process.env.FRONTEND_SOCIAL_URL?.trim() || "http://localhost:3004"
    ).replace(/\/+$/, "");
  }
  if (level === "sudoku") {
    return (
      process.env.FRONTEND_SUDOKU_URL?.trim() || "http://localhost:3006"
    ).replace(/\/+$/, "");
  }
  return (
    process.env.FRONTEND_WPSEEMOL_URL?.trim() ||
    process.env.FRONTEND_URL?.trim() ||
    "http://localhost:3000"
  ).replace(/\/+$/, "");
}
