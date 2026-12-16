import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { syncProfile } from "@/lib/auth/profile";
import { safeNextPath } from "@/lib/auth/validation";
import { siteUrl } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

const ALLOWED: EmailOtpType[] = ["signup", "email", "recovery", "email_change"];

/**
 * Link dari template email Supabase:
 *   {{ .SiteURL }}/auth/konfirmasi?token_hash={{ .TokenHash }}&type=email
 *   {{ .SiteURL }}/auth/konfirmasi?token_hash={{ .TokenHash }}&type=recovery
 * AKN-01: link verifikasi hanya bisa dipakai sekali (dijamin Supabase).
 */
export async function GET(request: NextRequest) {
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const type = request.nextUrl.searchParams.get("type") as EmailOtpType | null;

  if (tokenHash && type && ALLOWED.includes(type)) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (!error && data.user) {
      await syncProfile(data.user);
      const next = type === "recovery" ? "/atur-password" : safeNextPath(request.nextUrl.searchParams.get("next"));
      return NextResponse.redirect(`${siteUrl()}${next}`);
    }
  }
  return NextResponse.redirect(`${siteUrl()}/masuk?error=linkInvalid`);
}
