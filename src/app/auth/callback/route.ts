import { NextResponse, type NextRequest } from "next/server";
import { syncProfile } from "@/lib/auth/profile";
import { safeNextPath } from "@/lib/auth/validation";
import { siteUrl } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

/**
 * Tujuan redirect Google OAuth (AKN-02) dan link email berbasis PKCE.
 * AKN-02: Supabase menggabungkan akun Google dengan akun email yang sama secara otomatis.
 */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const next = safeNextPath(request.nextUrl.searchParams.get("next"));

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data.user) {
      await syncProfile(data.user);
      return NextResponse.redirect(`${siteUrl()}${next}`);
    }
  }
  return NextResponse.redirect(`${siteUrl()}/masuk?error=linkInvalid`);
}
