import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getResultsDeclared } from "@/lib/settings/site-flags";
import { SITE_CONFIG } from "@/config/site";
import { evaluateTimingIntegrity } from "@/lib/puzzles/timer";
import {
  BUCKET_PURCHASE_PROOFS,
  BUCKET_PUZZLE_PHOTOS,
  createSafeSignedUrl,
  createSafeSignedUrls,
} from "@/lib/uploads/storage";
import { extensionForMime, type AllowedMime } from "@/lib/uploads/validate-file";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const db = createSupabaseAdminClient();
  const [solutionsCountRes, resultsDeclared, latestRunRes] = await Promise.all([
    db.from("official_solutions").select("puzzle_number", { count: "exact", head: true }),
    getResultsDeclared(),
    db
      .from("result_runs")
      .select("id, run_by, total_solutions_present, total_submissions_checked, total_winners, status, created_at")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const latestRun = latestRunRes.data || null;
  let winners: Array<Record<string, unknown>> = [];

  if (latestRun) {
    const { data: winnerRows } = await db
      .from("result_winners")
      .select(
        "id, run_id, user_id, player_email, player_name, role_at_match, matched_puzzles, matched_count, grand_prize_eligible, per_puzzle_prize_usd, total_prize_usd, verification_status, verification_note, verified_by, verified_at"
      )
      .eq("run_id", latestRun.id)
      .order("total_prize_usd", { ascending: false });

    const rows = winnerRows || [];
    const userIds = Array.from(new Set(rows.map((w) => w.user_id as string)));

    const [proofsRes, photosRes, subsRes] = await Promise.all([
      db
        .from("purchase_proofs")
        .select("user_id, order_id, duplicate_order_id_flag, screenshot_path, screenshot_mime, book_photo_path, book_photo_mime, status")
        .in("user_id", userIds.length > 0 ? userIds : ["00000000-0000-0000-0000-000000000000"]),
      db
        .from("puzzle_photos")
        .select("user_id, puzzle_number, storage_path, mime_type")
        .in("user_id", userIds.length > 0 ? userIds : ["00000000-0000-0000-0000-000000000000"]),
      db
        .from("submissions")
        .select("user_id, puzzle_number, status, solving_time_ms, solving_time_seconds, wall_clock_ms, heartbeat_count, ignored_gap_ms")
        .in("user_id", userIds.length > 0 ? userIds : ["00000000-0000-0000-0000-000000000000"])
        .eq("status", "submitted"),
    ]);

    const subsByUser = new Map<string, Array<{
      puzzle_number: number;
      status: string;
      solving_time_ms: number | null;
      solving_time_seconds: number | null;
      wall_clock_ms: number | null;
      heartbeat_count: number | null;
      ignored_gap_ms: number | null;
    }>>();
    for (const s of subsRes.data || []) {
      const uid = s.user_id as string;
      const list = subsByUser.get(uid) || [];
      list.push(s as {
        puzzle_number: number;
        status: string;
        solving_time_ms: number | null;
        solving_time_seconds: number | null;
        wall_clock_ms: number | null;
        heartbeat_count: number | null;
        ignored_gap_ms: number | null;
      });
      subsByUser.set(uid, list);
    }

    const proofByUser = new Map((proofsRes.data || []).map((p) => [p.user_id as string, p]));
    const photosByUser = new Map<string, Array<{ puzzle_number: number; storage_path: string; mime_type: string }>>();
    for (const ph of photosRes.data || []) {
      const uid = ph.user_id as string;
      const list = photosByUser.get(uid) || [];
      list.push(ph as { puzzle_number: number; storage_path: string; mime_type: string });
      photosByUser.set(uid, list);
    }

    // Batch sign all non-PDF proof images and matched puzzle photos (2 requests instead of N+1)
    const proofImagePaths: string[] = [];
    for (const p of proofsRes.data || []) {
      if (p.screenshot_mime !== "application/pdf" && p.screenshot_path) {
        proofImagePaths.push(p.screenshot_path as string);
      }
      if (p.book_photo_path) {
        proofImagePaths.push(p.book_photo_path as string);
      }
    }
    const matchedPhotoPaths: string[] = [];
    for (const w of rows) {
      const matchedSet = new Set((w.matched_puzzles as number[]) || []);
      for (const ph of photosByUser.get(w.user_id as string) || []) {
        if (matchedSet.has(ph.puzzle_number)) {
          matchedPhotoPaths.push(ph.storage_path);
        }
      }
    }

    const [proofImageMap, puzzlePhotoMap] = await Promise.all([
      createSafeSignedUrls(BUCKET_PURCHASE_PROOFS, proofImagePaths),
      createSafeSignedUrls(BUCKET_PUZZLE_PHOTOS, matchedPhotoPaths),
    ]);

    winners = await Promise.all(
      rows.map(async (w) => {
        const uid = w.user_id as string;
        const proof = proofByUser.get(uid);
        let proofView: Record<string, unknown> | null = null;
        if (proof) {
          const sExt = extensionForMime(proof.screenshot_mime as AllowedMime);
          const screenshotUrl =
            proof.screenshot_mime === "application/pdf"
              ? await createSafeSignedUrl({
                  bucket: BUCKET_PURCHASE_PROOFS,
                  path: proof.screenshot_path as string,
                  mimeType: proof.screenshot_mime as string,
                  downloadName: `winner-proof-screenshot.${sExt}`,
                  forceDownload: true,
                })
              : proofImageMap.get(proof.screenshot_path as string) ?? null;
          const bookPhotoUrl =
            proofImageMap.get(proof.book_photo_path as string) ?? null;
          proofView = {
            orderId: proof.order_id,
            status: proof.status,
            duplicateOrderIdFlag: Boolean(proof.duplicate_order_id_flag),
            screenshotMime: proof.screenshot_mime,
            screenshotUrl,
            bookPhotoUrl,
          };
        }

        const userPhotos = photosByUser.get(uid) || [];
        const matchedSet = new Set((w.matched_puzzles as number[]) || []);
        const photoViews = userPhotos
          .filter((ph) => matchedSet.has(ph.puzzle_number))
          .map((ph) => ({
            puzzleNumber: ph.puzzle_number,
            signedUrl: puzzlePhotoMap.get(ph.storage_path) ?? null,
          }));

        const userSubs = subsByUser.get(uid) || [];
        const flaggedTimings = userSubs
          .filter((s) => matchedSet.has(s.puzzle_number))
          .map((s) => {
            const solvingTimeMs =
              typeof s.solving_time_ms === "number" && s.solving_time_ms > 0
                ? s.solving_time_ms
                : (s.solving_time_seconds ?? 0) * 1000;
            const check = evaluateTimingIntegrity({
              status: s.status,
              solvingTimeMs,
              wallClockMs: s.wall_clock_ms ?? null,
              heartbeatCount: s.heartbeat_count ?? 0,
              ignoredGapMs: s.ignored_gap_ms ?? 0,
              minReasonableSolveMs: SITE_CONFIG.minReasonableSolveMs,
              timingGapMinIgnoredMs: SITE_CONFIG.timingGapMinIgnoredMs,
              timingGapRatioThreshold: SITE_CONFIG.timingGapRatioThreshold,
            });
            return {
              puzzleNumber: s.puzzle_number,
              solvingTimeMs,
              wallClockMs: s.wall_clock_ms ?? null,
              heartbeatCount: s.heartbeat_count ?? 0,
              ignoredGapMs: s.ignored_gap_ms ?? 0,
              flagged: check.flagged,
              reasons: check.reasons,
            };
          })
          .filter((t) => t.flagged);

        return {
          ...w,
          proof: proofView,
          puzzlePhotos: photoViews,
          timingFlags: flaggedTimings,
        };
      })
    );
  }

  return NextResponse.json(
    {
      solutionsCount: solutionsCountRes.count ?? 0,
      resultsDeclared,
      latestRun,
      winners,
    },
    {
      headers: {
        "X-Robots-Tag": "noindex, nofollow, noarchive",
        "Cache-Control": "no-store",
      },
    }
  );
}
