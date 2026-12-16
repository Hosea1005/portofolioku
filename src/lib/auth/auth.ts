import "server-only";
import { hash, verify } from "@node-rs/argon2";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { twoFactor } from "better-auth/plugins/two-factor";
import { getDb } from "@/db";
import { accounts, sessions, twoFactors, users, verifications } from "@/db/schema";
import { sendEmail } from "@/lib/email";
import { siteUrl } from "@/lib/env";
import { t } from "@/lib/i18n";
import { googleEnabled } from "./providers";

/**
 * Konfigurasi Better Auth. Semua data akun ada di Postgres milik sendiri.
 * Dibuat saat pertama dipakai supaya build tidak butuh DATABASE_URL.
 */
function createAuth() {
  // AKN-02: "select_account" supaya pengguna bisa memilih akun Google, bukan langsung akun terakhir.
  const google = googleEnabled()
    ? { clientId: process.env.GOOGLE_CLIENT_ID!, clientSecret: process.env.GOOGLE_CLIENT_SECRET!, prompt: "select_account" as const }
    : undefined;

  return betterAuth({
    appName: "Portofolioku",
    baseURL: siteUrl(),
    secret: process.env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(getDb(), {
      provider: "pg",
      schema: { user: users, session: sessions, account: accounts, verification: verifications, twoFactor: twoFactors },
    }),
    advanced: { database: { generateId: "uuid" } },

    user: {
      additionalFields: {
        role: { type: "string", input: false, defaultValue: "user" },
      },
    },

    // AKN-01 dan AKN-03
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      // Alur 1: boleh lanjut sebelum verifikasi. Penerbitan diblokir di server sampai terverifikasi.
      requireEmailVerification: false,
      autoSignIn: true,
      // PRD Keamanan: Argon2id.
      password: { hash: (password) => hash(password), verify: ({ hash: h, password }) => verify(h, password) },
      resetPasswordTokenExpiresIn: 60 * 60, // 1 jam
      revokeSessionsOnPasswordReset: true, // AKN-03: semua sesi dikeluarkan
      sendResetPassword: async ({ user, url }) => {
        await sendEmail({
          to: user.email,
          subject: t("email.reset.subject"),
          text: t("email.reset.body", { name: user.name, url }),
        });
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: true,
      expiresIn: 24 * 60 * 60, // AKN-01: 24 jam, sekali pakai
      sendVerificationEmail: async ({ user, url }) => {
        await sendEmail({
          to: user.email,
          subject: t("email.verify.subject"),
          text: t("email.verify.body", { name: user.name, url }),
        });
      },
    },

    // AKN-02
    socialProviders: google ? { google } : {},
    account: { accountLinking: { enabled: true, trustedProviders: ["google"] } },

    // PRD Keamanan: rate limit login 5 kali per menit per IP.
    rateLimit: {
      enabled: true,
      window: 60,
      max: 100,
      customRules: {
        "/sign-in/email": { window: 60, max: 5 },
        "/sign-up/email": { window: 60, max: 5 },
        "/request-password-reset": { window: 60, max: 3 },
        "/two-factor/verify-totp": { window: 60, max: 5 },
      },
    },

    plugins: [
      twoFactor({ issuer: "Portofolioku" }),
      nextCookies(), // harus terakhir: menulis cookie dari Server Action
    ],
  });
}

export type Auth = ReturnType<typeof createAuth>;
let instance: Auth | undefined;

export function getAuth(): Auth {
  instance ??= createAuth();
  return instance;
}
