"use client";

import Link from "next/link";
import { useAuth } from "@/components/AuthProvider";
import { googleLoginUrl } from "@/lib/auth";

export function SiteHeader() {
  const { user, loading, logout, label } = useAuth();

  return (
    <header className="site-header">
      <Link href="/" className="brand">
        Social
        <span>wpseemol</span>
      </Link>
      <nav className="nav">
        {loading ? (
          <span className="mono">…</span>
        ) : user ? (
          <>
            <Link href={`/u/${user.id}`}>{label}</Link>
            <button type="button" className="btn ghost" onClick={() => void logout()}>
              Sign out
            </button>
          </>
        ) : (
          <a className="btn" href={googleLoginUrl()}>
            Sign in
          </a>
        )}
      </nav>
    </header>
  );
}
