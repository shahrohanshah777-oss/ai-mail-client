import { auth } from '@/lib/auth';

export default auth((req) => {
  const isLoggedIn = !!req.auth;
  const isAuthRoute = req.nextUrl.pathname.startsWith('/auth');

  // If not logged in and not on an auth route, redirect to signin
  if (!isLoggedIn && !isAuthRoute) {
    return Response.redirect(new URL('/auth/signin', req.nextUrl.origin));
  }

  // If logged in and on an auth route (like /auth/signin), redirect to home
  if (isLoggedIn && isAuthRoute) {
    return Response.redirect(new URL('/', req.nextUrl.origin));
  }
});

export const config = {
  matcher: ['/((?!api/auth|api/webhooks|_next/static|_next/image|favicon.ico).*)'],
};
