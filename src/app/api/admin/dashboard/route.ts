import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const db = createSupabaseAdminClient();
  const [playersRes, bookOwnersRes, proofsWaitingRes, submissionsRes] =
    await Promise.all([
      db.from("profiles").select("id", { count: "exact", head: true }),
      db
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .eq("role", "book_owner")
        .eq("book_proof_status", "approved"),
      db
        .from("purchase_proofs")
        .select("id", { count: "exact", head: true })
        .eq("status", "pending"),
      db
        .from("submissions")
        .select("id", { count: "exact", head: true })
        .eq("status", "submitted"),
    ]);

  return NextResponse.json(
    {
      counts: {
        players: playersRes.count ?? 0,
        bookOwners: bookOwnersRes.count ?? 0,
        proofsWaiting: proofsWaitingRes.count ?? 0,
        submissions: submissionsRes.count ?? 0,
      },
    },
    {
      headers: {
        "X-Robots-Tag": "noindex, nofollow, noarchive",
        "Cache-Control": "no-store",
      },
    }
  );
}
