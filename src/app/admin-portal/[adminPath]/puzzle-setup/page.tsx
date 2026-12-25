import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/admin/session";
import { AdminShell } from "@/components/admin/AdminShell";
import { PuzzleSetupClient } from "@/components/admin/PuzzleSetupClient";

export const dynamic = "force-dynamic";

export default async function AdminPuzzleSetupPage({
  params,
}: {
  params: Promise<{ adminPath: string }>;
}) {
  const { adminPath } = await params;
  const admin = await getCurrentAdmin();
  if (!admin) {
    redirect(`/admin-portal/${adminPath}/login`);
  }

  return (
    <AdminShell adminPath={adminPath} adminEmail={admin.email}>
      <PuzzleSetupClient />
    </AdminShell>
  );
}
