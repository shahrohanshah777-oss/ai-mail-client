import 'next-auth';

/**
 * Extend the default NextAuth types to include our custom
 * session properties (accessToken, error).
 */
declare module 'next-auth' {
  interface Session {
    accessToken: string;
    error?: string;
  }
}
