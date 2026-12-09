'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { SIGN_IN_PATH } from '@/lib/auth/routing';

/** Alias — some users type `/login`; keep one sign-in surface. */
export default function LoginAliasPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace(SIGN_IN_PATH);
  }, [router]);

  return (
    <div className="flex min-h-screen items-center justify-center text-sm text-zinc-500">
      Redirecting to sign in…
    </div>
  );
}
