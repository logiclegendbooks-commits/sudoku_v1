import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/admin/session";
import { AdminLoginClient } from "@/components/admin/AdminLoginClient";

export const dynamic = "force-dynamic";

export default async function AdminLoginPage({
  params,
}: {
  params: Promise<{ adminPath: string }>;
}) {
  const { adminPath } = await params;
  const admin = await getCurrentAdmin();
  if (admin) {
    redirect(`/admin-portal/${adminPath}`);
  }

  return <AdminLoginClient adminPath={adminPath} />;
}
