import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { safeNextPath } from "@/lib/auth/session";
import { VALID_COUNTRY_CODES } from "@/config/countries";
import { getClientIp, logAuthEvent } from "@/lib/auth/events";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeNextPath(searchParams.get("next"), "/dashboard");
  const requestedCountry = (searchParams.get("country") || "US").toUpperCase();
  const countryCode = VALID_COUNTRY_CODES.has(requestedCountry)
    ? requestedCountry
    : "US";

  if (!code) {
    return NextResponse.redirect(`${origin}/login?error=oauth`);
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  if (error || !data.user) {
    return NextResponse.redirect(`${origin}/login?error=oauth`);
  }

  const admin = createSupabaseAdminClient();
  const email = (data.user.email || "").trim().toLowerCase();
  const fullName =
    (data.user.user_metadata?.full_name as string | undefined) ||
    (data.user.user_metadata?.name as string | undefined) ||
    email.split("@")[0] ||
    "Player";

  const { data: existing } = await admin
    .from("profiles")
    .select("id")
    .eq("id", data.user.id)
    .maybeSingle();

  if (!existing) {
    await admin.from("profiles").insert({
      id: data.user.id,
      email,
      full_name: fullName,
      role: "free_player",
      book_proof_status: "not_uploaded",
      country_code: countryCode,
      email_verified_at: new Date().toISOString(),
    });
  }

  await logAuthEvent({
    userId: data.user.id,
    eventType: "google_login",
    ip: getClientIp(request),
    userAgent: request.headers.get("user-agent"),
  });

  return NextResponse.redirect(`${origin}${next}`);
}
