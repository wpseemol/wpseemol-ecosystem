import { lazy, Suspense, useState, type ReactNode } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Loader2, LogOut, ShieldAlert } from "lucide-react";
import { type AuthUser, clearToken, googleLoginUrl, logout, setToken } from "@/lib/api";
import { useAppDispatch } from "@/store";
import { adminApi, useAdminCheckQuery, useMeQuery } from "@/store/api";
import { PageTransition } from "@/components/PageTransition";
import { AppShell } from "@/components/layout/AppShell";
import { BrandLogo } from "@/components/BrandLogo";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/misc";
import { OverviewPage } from "@/pages/OverviewPage";

const AnalyticsPage = lazy(() => import("@/pages/AnalyticsPage").then((m) => ({ default: m.AnalyticsPage })));
const UsagePage = lazy(() => import("@/pages/UsagePage").then((m) => ({ default: m.UsagePage })));
const UsersPage = lazy(() => import("@/pages/UsersPage").then((m) => ({ default: m.UsersPage })));
const ContactsPage = lazy(() => import("@/pages/ContactsPage").then((m) => ({ default: m.ContactsPage })));
const PostsPage = lazy(() => import("@/pages/PostsPage").then((m) => ({ default: m.PostsPage })));
const AdsPage = lazy(() => import("@/pages/AdsPage").then((m) => ({ default: m.AdsPage })));
const GamesPage = lazy(() => import("@/pages/GamesPage").then((m) => ({ default: m.GamesPage })));

function PageFallback() {
  return (
    <div className="flex flex-col gap-4">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-64 w-full rounded-card" />
    </div>
  );
}

function CenterCard({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-svh place-items-center bg-ink px-4">
      <Card className="w-full max-w-sm">{children}</Card>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.5 5.5 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.7Z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3a7.2 7.2 0 0 1-10.8-3.8h-4v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1Z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1A7.2 7.2 0 0 1 12 4.8Z" />
    </svg>
  );
}

const CALLBACK_ERRORS: Record<string, string> = {
  email_not_verified: "Your Google email is not verified.",
  invalid_state: "The sign-in link expired. Try again.",
};

function LoginGate({
  user,
  isAdmin,
  loading,
  error,
  onSignOut,
  children,
}: {
  user: AuthUser | null;
  isAdmin: boolean;
  loading: boolean;
  error: string | null;
  onSignOut: () => void;
  children: ReactNode;
}) {
  if (loading) {
    return (
      <div className="grid min-h-svh place-items-center bg-ink text-muted">
        <Loader2 className="size-6 animate-spin" aria-label="Loading" />
      </div>
    );
  }
  if (!user) {
    return (
      <CenterCard>
        <CardHeader className="text-center">
          <BrandLogo size="lg" className="mx-auto mb-1" />
          <CardTitle className="font-mono text-xs font-medium tracking-[0.16em] text-muted uppercase">Admin dashboard</CardTitle>
          <CardDescription>Sign in with the Google account listed in ADMIN_EMAILS.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {error ? (
            <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger" role="alert">
              {CALLBACK_ERRORS[error] ?? "Sign-in failed. Try again."}
            </p>
          ) : null}
          <Button asChild variant="outline" size="lg" className="w-full">
            <a href={googleLoginUrl()}>
              <GoogleIcon />
              Sign in with Google
            </a>
          </Button>
        </CardContent>
      </CenterCard>
    );
  }
  if (!isAdmin) {
    return (
      <CenterCard>
        <CardHeader className="text-center">
          <span className="mx-auto mb-2 grid size-11 place-items-center rounded-xl bg-danger/12 text-danger">
            <ShieldAlert className="size-5" />
          </span>
          <CardTitle className="text-xl">Not an admin</CardTitle>
          <CardDescription>
            Signed in as <span className="font-medium text-body">{user.email}</span>. Only emails in ADMIN_EMAILS can
            open the dashboard.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="outline" className="w-full" onClick={onSignOut}>
            <LogOut />
            Sign out
          </Button>
        </CardContent>
      </CenterCard>
    );
  }
  return <>{children}</>;
}

/** OAuth callback: keep the token, then drop it from the address bar. */
function takeCallbackToken(): string | null {
  if (window.location.pathname !== "/login/callback") return null;
  const params = new URLSearchParams(window.location.search);
  const token = params.get("token");
  if (token) setToken(token);
  window.history.replaceState({}, "", "/");
  return params.get("error");
}

export function App() {
  const [callbackError] = useState(takeCallbackToken);
  const location = useLocation();
  const dispatch = useAppDispatch();
  const me = useMeQuery();
  const user = me.data ?? null;
  const check = useAdminCheckQuery(undefined, { skip: !user });
  const loading = me.isLoading || (Boolean(user) && check.isLoading);
  const isAdmin = Boolean(user && check.data);

  const signOut = () =>
    void logout().then(() => {
      clearToken();
      dispatch(adminApi.util.resetApiState());
    });

  return (
    <LoginGate user={user} isAdmin={isAdmin} loading={loading} error={callbackError} onSignOut={signOut}>
      {user ? (
        <AppShell user={user} onSignOut={signOut}>
          <PageTransition routeKey={location.pathname}>
            <div className="shell mx-auto w-full">
              <Suspense fallback={<PageFallback />}>
              <Routes>
                <Route path="/" element={<OverviewPage />} />
                <Route path="/analytics" element={<AnalyticsPage />} />
                <Route path="/usage" element={<UsagePage />} />
                <Route path="/users" element={<UsersPage />} />
                <Route path="/contacts" element={<ContactsPage />} />
                <Route path="/posts" element={<PostsPage />} />
                <Route path="/ads" element={<AdsPage />} />
                <Route path="/games" element={<GamesPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
              </Suspense>
            </div>
          </PageTransition>
        </AppShell>
      ) : null}
    </LoginGate>
  );
}
