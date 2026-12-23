import { useEffect, useState } from "react";
import { Link, Navigate, Route, Routes, useLocation } from "react-router-dom";
import {
  type AuthUser,
  clearToken,
  fetchMe,
  googleLoginUrl,
  logout,
  setToken,
} from "@/lib/api";
import { PageTransition } from "@/components/PageTransition";
import { AdsPage } from "@/pages/AdsPage";
import { ContactsPage } from "@/pages/ContactsPage";
import { PostsPage } from "@/pages/PostsPage";
import { UsersPage } from "@/pages/UsersPage";

function LoginGate({
  user,
  loading,
  children,
}: {
  user: AuthUser | null;
  loading: boolean;
  children: React.ReactNode;
}) {
  if (loading) {
    return (
      <div className="center">
        <p className="muted">Loading…</p>
      </div>
    );
  }
  if (!user) {
    return (
      <div className="center">
        <div>
          <h1>Admin Dashboard</h1>
          <p className="muted">Google sign-in. Admin role required.</p>
          <p style={{ marginTop: "1rem" }}>
            <a className="btn" href={googleLoginUrl()}>
              Sign in with Google
            </a>
          </p>
        </div>
      </div>
    );
  }
  if (user.role !== "admin") {
    return (
      <div className="center">
        <div>
          <h1>Forbidden</h1>
          <p className="muted">
            Signed in as {user.email}, but this account is not admin.
          </p>
          <button
            type="button"
            className="btn ghost"
            onClick={() => void logout().then(() => window.location.reload())}
          >
            Sign out
          </button>
        </div>
      </div>
    );
  }
  return <>{children}</>;
}

export function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const location = useLocation();

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (location.pathname === "/login/callback") {
      const token = params.get("token");
      const error = params.get("error");
      if (error) {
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
  }, [location.pathname, location.search]);

  return (
    <div className="shell">
      <LoginGate user={user} loading={loading}>
        <header className="header">
          <div className="brand">
            Admin Dashboard
            <small>wpseemol</small>
          </div>
          <nav className="nav">
            <Link
              to="/"
              className={location.pathname === "/" ? "active" : undefined}
            >
              Users
            </Link>
            <Link
              to="/contacts"
              className={
                location.pathname === "/contacts" ? "active" : undefined
              }
            >
              Contacts
            </Link>
            <Link
              to="/posts"
              className={location.pathname === "/posts" ? "active" : undefined}
            >
              Posts
            </Link>
            <Link
              to="/ads"
              className={location.pathname === "/ads" ? "active" : undefined}
            >
              Ads
            </Link>
            <span className="muted">{user?.email}</span>
            <button
              type="button"
              className="btn ghost"
              onClick={() =>
                void logout().then(() => {
                  clearToken();
                  setUser(null);
                })
              }
            >
              Sign out
            </button>
          </nav>
        </header>
        <PageTransition routeKey={location.pathname}>
          <Routes>
            <Route path="/" element={<UsersPage />} />
            <Route path="/contacts" element={<ContactsPage />} />
            <Route path="/posts" element={<PostsPage />} />
            <Route path="/ads" element={<AdsPage />} />
            <Route
              path="/login/callback"
              element={<p className="muted">…</p>}
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </PageTransition>
      </LoginGate>
    </div>
  );
}
