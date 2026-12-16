export type GoogleProfile = {
  id: string;
  email: string;
  name: string | null;
  picture: string | null;
  emailVerified: boolean;
};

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
    scope: "openid email profile",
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
  | "social";

/** Default (wpseemol) — kept for call sites that do not know level yet. */
export function frontendRedirectBase(): string {
  return frontendRedirectBaseForLevel("wpseemol");
}

/** OAuth success/error redirects must land on the app that started login. */
export function frontendRedirectBaseForLevel(level: FrontendLevel): string {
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
  return (
    process.env.FRONTEND_WPSEEMOL_URL?.trim() ||
    process.env.FRONTEND_URL?.trim() ||
    "http://localhost:3000"
  ).replace(/\/+$/, "");
}
