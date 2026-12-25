import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/admin/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { AdminShell } from "@/components/admin/AdminShell";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage({
  params,
}: {
  params: Promise<{ adminPath: string }>;
}) {
  const { adminPath } = await params;
  const admin = await getCurrentAdmin();
  if (!admin) {
    redirect(`/admin-portal/${adminPath}/login`);
  }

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

  const base = `/admin-portal/${adminPath}`;
  const cards = [
    { label: "Total players", value: playersRes.count ?? 0, href: `${base}/submissions` },
    { label: "Approved book owners", value: bookOwnersRes.count ?? 0, href: `${base}/proof-review` },
    { label: "Proofs waiting", value: proofsWaitingRes.count ?? 0, href: `${base}/proof-review` },
    { label: "Submitted puzzles", value: submissionsRes.count ?? 0, href: `${base}/submissions` },
  ];

  return (
    <AdminShell adminPath={adminPath} adminEmail={admin.email}>
      <div className="flex flex-col gap-gutter-lg">
        <header>
          <h1 className="font-headline text-headline-lg text-primary">Dashboard</h1>
          <p className="text-body-md text-on-surface-variant">
            Desktop-only contest operations overview.
          </p>
        </header>

        <div className="grid grid-cols-4 gap-gutter-md">
          {cards.map((c) => (
            <Link
              key={c.label}
              href={c.href}
              className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg hover:border-primary transition-colors flex flex-col gap-2"
            >
              <span className="text-xs uppercase font-bold text-outline">{c.label}</span>
              <span className="font-headline text-headline-lg text-primary tabular-nums">
                {c.value.toLocaleString()}
              </span>
            </Link>
          ))}
        </div>

        <section className="grid grid-cols-2 gap-gutter-md">
          <Link
            href={`${base}/proof-review`}
            className="bg-surface-container-lowest border-2 border-accent rounded-md p-gutter-lg flex flex-col gap-1 hover:bg-gold-container/20"
          >
            <h2 className="font-headline text-headline-sm text-primary">Review proofs</h2>
            <p className="text-sm text-on-surface-variant">
              Inspect order IDs, screenshots, and book photos via short-lived signed URLs.
            </p>
          </Link>

          <Link
            href={`${base}/puzzle-setup`}
            className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-1 hover:border-primary"
          >
            <h2 className="font-headline text-headline-sm text-primary">Puzzle setup</h2>
            <p className="text-sm text-on-surface-variant">
              Configure all 100 puzzles, official solutions, dates, and dry-run imports.
            </p>
          </Link>
        </section>
      </div>
    </AdminShell>
  );
}
