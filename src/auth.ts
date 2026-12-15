import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { loginSchema } from "@/validators/admin";
import { verifyAdminCredentials } from "@/services/admin-auth.service";

export const SESSION_HOURS = 8;

/**
 * Admin-only sign-in. There are no job-seeker accounts. Sessions are signed JWTs in an httpOnly
 * cookie; the admin record is re-checked on every protected request (see lib/admin-guard.ts), so
 * deactivating an admin takes effect immediately.
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  session: { strategy: "jwt", maxAge: SESSION_HOURS * 3600 },
  pages: { signIn: "/admin/login" },
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(raw) {
        const parsed = loginSchema.safeParse(raw);
        if (!parsed.success) return null;
        return verifyAdminCredentials(parsed.data.email, parsed.data.password);
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user?.id) token.adminId = user.id;
      return token;
    },
    session({ session, token }) {
      if (typeof token.adminId === "string") session.user.id = token.adminId;
      return session;
    },
  },
});
