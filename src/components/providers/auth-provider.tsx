'use client';

import { SessionProvider } from 'next-auth/react';

/**
 * Wraps the application in NextAuth's SessionProvider so
 * useSession() works in any client component.
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  return <SessionProvider>{children}</SessionProvider>;
}
