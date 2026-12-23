import { useEffect, useState, type ReactNode } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Loader2, LogOut, ShieldAlert } from "lucide-react";
import { type AuthUser, clearToken, fetchMe, googleLoginUrl, logout, setToken } from "@/lib/api";
import { PageTransition } from "@/components/PageTransition";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AdsPage } from "@/pages/AdsPage";
import { AnalyticsPage } from "@/pages/AnalyticsPage";
import { ContactsPage } from "@/pages/ContactsPage";
import { OverviewPage } from "@/pages/OverviewPage";
import { PostsPage } from "@/pages/PostsPage";
import { UsagePage } from "@/pages/UsagePage";
import { UsersPage } from "@/pages/UsersPage";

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

function LoginGate({
  user,
  loading,
  onSignOut,
  children,
}: {
  user: AuthUser | null;
  loading: boolean;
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
          <span className="mx-auto mb-2 grid size-11 place-items-center rounded-xl bg-brand-600 font-display text-lg font-bold text-white">
            W
          </span>
          <CardTitle className="text-xl">wpseemol admin</CardTitle>
          <CardDescription>Sign in with the Google account listed in ADMIN_EMAILS.</CardDescription>
        </CardHeader>
        <CardContent>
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
  if (user.role !== "admin") {
    return (
      <CenterCard>
        <CardHeader className="text-center">
          <span className="mx-auto mb-2 grid size-11 place-items-center rounded-xl bg-danger/12 text-danger">
            <ShieldAlert className="size-5" />
          </span>
          <CardTitle className="text-xl">Not an admin</CardTitle>
          <CardDescription>
            Signed in as <span className="font-medium text-body">{user.email}</span>, but this account has no admin role.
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

export function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const location = useLocation();

  useEffect(() => {
    if (location.pathname === "/login/callback") {
      const params = new URLSearchParams(location.search);
      const token = params.get("token");
      if (params.get("error")) {
        setLoading(false);
        return;
      }
      if (token) {
        setToken(token);
        void fetchMe().then((me) => {
          setUser(me);
          setLoading(false);
          window.history.replaceState({}, "", "/");
        });
        return;
      }
    }
    void fetchMe().then((me) => {
      setUser(me);
      setLoading(false);
    });
    // Only on first load / OAuth callback — not on every route change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const signOut = () =>
    void logout().then(() => {
      clearToken();
      setUser(null);
    });

  return (
    <LoginGate user={user} loading={loading} onSignOut={signOut}>
      {user ? (
        <AppShell user={user} onSignOut={signOut}>
          <PageTransition routeKey={location.pathname}>
            <div className="shell mx-auto w-full">
              <Routes>
                <Route path="/" element={<OverviewPage />} />
                <Route path="/analytics" element={<AnalyticsPage />} />
                <Route path="/usage" element={<UsagePage />} />
                <Route path="/users" element={<UsersPage />} />
                <Route path="/contacts" element={<ContactsPage />} />
                <Route path="/posts" element={<PostsPage />} />
                <Route path="/ads" element={<AdsPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </div>
          </PageTransition>
        </AppShell>
      ) : null}
    </LoginGate>
  );
}
