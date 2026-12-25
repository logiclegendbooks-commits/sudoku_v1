import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAdminPath } from "@/lib/admin/config";

export const metadata: Metadata = {
  title: "Admin Console — Billionaire by Sudoku",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export const dynamic = "force-dynamic";

export default async function AdminPortalLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ adminPath: string }>;
}) {
  const { adminPath } = await params;
  const configured = getAdminPath();
  if (!configured || adminPath !== configured) {
    notFound();
  }

  return <>{children}</>;
}
