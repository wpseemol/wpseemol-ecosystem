'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';

function CallbackInner() {
  const params = useSearchParams();
  const router = useRouter();
  const { loginWithToken } = useAuth();
  const [message, setMessage] = useState('Finishing Google sign-in…');

  useEffect(() => {
    const token = params.get('token');
    if (!token) {
      setMessage('Missing token from Google callback.');
      router.replace('/login?error=missing_code');
      return;
    }

    void (async () => {
      try {
        await loginWithToken(token);
        let next = '/account';
        try {
          const stored = sessionStorage.getItem('wpseemol_login_next');
          sessionStorage.removeItem('wpseemol_login_next');
          if (stored && stored.startsWith('/') && !stored.startsWith('//')) {
            next = stored;
          }
        } catch {
          // ignore
        }
        router.replace(next);
      } catch {
        setMessage('Could not complete sign-in.');
        router.replace('/login?error=google_failed');
      }
    })();
  }, [loginWithToken, params, router]);

  return (
    <section className="shell flex min-h-[60vh] items-center justify-center py-24">
      <p className="text-sm text-muted">{message}</p>
    </section>
  );
}

export default function LoginCallbackPage() {
  return (
    <Suspense
      fallback={
        <section className="shell py-24 text-center text-muted">
          Completing sign-in…
        </section>
      }
    >
      <CallbackInner />
    </Suspense>
  );
}
