"use server";

import { redirect } from "next/navigation";
import type { z } from "zod";
import { authErrorKey } from "@/lib/auth/errors";
import { syncProfile } from "@/lib/auth/profile";
import {
  forgotPasswordSchema,
  resetPasswordSchema,
  safeNextPath,
  signInSchema,
  signUpSchema,
} from "@/lib/auth/validation";
import { siteUrl } from "@/lib/env";
import { isMessageKey, t } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";

export type FormState = {
  error?: string;
  fieldErrors?: Record<string, string>;
  done?: boolean;
  email?: string;
};

function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? "form");
    if (!out[field]) out[field] = isMessageKey(issue.message) ? t(issue.message) : t("auth.errors.server");
  }
  return out;
}

function callbackUrl(next: string): string {
  return `${siteUrl()}/auth/callback?next=${encodeURIComponent(next)}`;
}

/** AKN-01 */
export async function signUp(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = signUpSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: { data: { name: parsed.data.name }, emailRedirectTo: callbackUrl("/app") },
  });
  if (error) return { error: t(authErrorKey(error.code)) };

  // Supabase tidak memberi error untuk email yang sudah terdaftar (anti-enumerasi),
  // tetapi mengembalikan user tanpa identitas.
  if (data.user && data.user.identities?.length === 0) {
    return { error: t("auth.errors.emailTaken") };
  }
  if (data.user) await syncProfile(data.user);

  if (data.session) redirect("/app");
  return { done: true, email: parsed.data.email };
}

export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = signInSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: t(authErrorKey(error.code)) };

  await syncProfile(data.user);
  redirect(safeNextPath(formData.get("next")));
}

/** AKN-02 */
export async function signInWithGoogle(formData: FormData): Promise<void> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: callbackUrl(safeNextPath(formData.get("next"))) },
  });
  if (error || !data.url) redirect("/masuk?error=server");
  redirect(data.url);
}

/** AKN-03: selalu tampilkan pesan yang sama, supaya tidak membocorkan email mana yang terdaftar. */
export async function requestPasswordReset(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = forgotPasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: callbackUrl("/atur-password"),
  });
  if (error?.code === "over_email_send_rate_limit" || error?.code === "over_request_rate_limit") {
    return { error: t("auth.errors.rateLimited") };
  }
  return { done: true };
}

/** AKN-03: setelah reset, semua sesi lain dikeluarkan. */
export async function updatePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = resetPasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: t(authErrorKey(error.code)) };

  await supabase.auth.signOut({ scope: "others" });
  redirect("/app");
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/masuk");
}
