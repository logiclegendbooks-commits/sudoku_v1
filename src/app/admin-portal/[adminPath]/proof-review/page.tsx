import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/admin/session";
import { AdminShell } from "@/components/admin/AdminShell";
import { ProofReviewClient } from "@/components/admin/ProofReviewClient";

export const dynamic = "force-dynamic";

export default async function AdminProofReviewPage({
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
      <ProofReviewClient />
    </AdminShell>
  );
}
