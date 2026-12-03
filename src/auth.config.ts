import type { NextAuthConfig } from 'next-auth';

// Redirects a logged-in visitor away (sign-in/sign-up pages don't make sense once authenticated).
const AUTH_ONLY_PATHS = ['/login', '/signup', '/forgot-password'];
// US-012/US-013: no sign-in required to join or play a quiz (the play page and its server
// actions POST to /play/...), and a signed-in user may still use them too. /discover lists
// only public quizzes, so anonymous visitors can browse it before playing.
const ALWAYS_PUBLIC_PATHS = ['/join', '/play', '/discover'];

// Edge-safe config (no adapter, no Node-only providers) so this can run in middleware.
export const authConfig = {
  pages: {
    signIn: '/login',
  },
  providers: [],
  callbacks: {
    authorized({ auth, request }) {
      const isLoggedIn = !!auth?.user;
      const { pathname } = request.nextUrl;

      if (ALWAYS_PUBLIC_PATHS.some((path) => pathname.startsWith(path))) {
        return true;
      }

      const isAuthOnlyPath = AUTH_ONLY_PATHS.some((path) => pathname.startsWith(path));
      if (isAuthOnlyPath) {
        if (isLoggedIn) {
          return Response.redirect(new URL('/', request.nextUrl));
        }
        return true;
      }

      if (!isLoggedIn) {
        return false; // redirects to pages.signIn
      }

      // US-001 DEC-11/AC1/AC3: OAuth sign-ins skip role/age-band capture, so route them
      // to onboarding until both are set.
      if (pathname.startsWith('/onboarding')) {
        return true;
      }
      if (!auth.user.role || !auth.user.ageBand) {
        return Response.redirect(new URL('/onboarding', request.nextUrl));
      }

      return true;
    },
    // Kept here (not just in auth.ts) so proxy.ts's edge-only NextAuth instance
    // also sees role/ageBand on the session when deciding onboarding redirects.
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.role = user.role ?? null;
        token.ageBand = user.ageBand ?? null;
      }
      // Lets the onboarding server action refresh the session after it updates the DB
      if (trigger === 'update' && session) {
        token.role = session.user?.role ?? token.role;
        token.ageBand = session.user?.ageBand ?? token.ageBand;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.sub!;
        session.user.role = token.role ?? null;
        session.user.ageBand = token.ageBand ?? null;
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
