import { z } from "zod";

/** AKN-01: email disimpan huruf kecil. */
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: "auth.errors.emailInvalid" }));

/** AKN-01: password minimal 8 karakter. */
export const passwordSchema = z.string().min(8, { error: "auth.errors.passwordTooShort" });

export const signUpSchema = z.object({
  name: z.string().trim().min(1, { error: "auth.errors.nameRequired" }).max(80),
  email: emailSchema,
  password: passwordSchema,
});

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, { error: "auth.errors.passwordRequired" }),
});

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z.object({ password: passwordSchema });

/**
 * Hanya izinkan redirect ke path internal, supaya link login tidak bisa
 * dipakai untuk mengirim orang ke situs lain.
 */
export function safeNextPath(next: unknown, fallback = "/app"): string {
  if (typeof next !== "string") return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}

export const totpSchema = z.object({
  code: z
    .string()
    .transform((v) => v.replace(/\s/g, ""))
    .pipe(z.string().regex(/^\d{6}$/, { error: "admin.mfa.wrongCode" })),
});
