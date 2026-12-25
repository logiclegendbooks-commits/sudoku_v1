"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { BrandLogo } from "@/components/layout/BrandLogo";

interface AdminShellProps {
  adminPath: string;
  adminEmail: string;
  children: React.ReactNode;
}

export function AdminShell({ adminPath, adminEmail, children }: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  const base = `/admin-portal/${adminPath}`;
  const navItems = [
    { href: base, label: "Dashboard", icon: "dashboard" },
    { href: `${base}/proof-review`, label: "Proof review", icon: "fact_check" },
    { href: `${base}/puzzle-setup`, label: "Puzzle setup", icon: "grid_on" },
    { href: `${base}/submissions`, label: "Submissions", icon: "table_rows" },
    { href: `${base}/results`, label: "Results", icon: "emoji_events" },
    { href: `${base}/audit-log`, label: "Audit log", icon: "history" },
  ];

  async function handleLogout() {
    setLoggingOut(true);
    await fetch("/api/admin/auth/logout", { method: "POST" });
    router.push(`${base}/login`);
    router.refresh();
  }

  return (
    <div className="min-h-screen flex bg-surface">
      {/* Desktop Sidebar */}
      <aside className="w-64 shrink-0 bg-primary text-on-primary flex flex-col justify-between border-r border-primary-container">
        <div className="p-gutter-lg flex flex-col gap-gutter-lg">
          <div className="flex flex-col gap-1">
            <BrandLogo href={base} size="sm" tone="dark" />
            <span className="text-xs uppercase tracking-widest text-accent font-bold">
              Admin Console
            </span>
          </div>

          <nav className="flex flex-col gap-1" aria-label="Admin navigation">
            {navItems.map((item) => {
              const active =
                item.href === base
                  ? pathname === base
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-gutter-sm px-gutter-md py-2.5 rounded-md font-label text-label-md transition-colors ${
                    active
                      ? "bg-accent text-on-accent font-bold"
                      : "text-on-primary/85 hover:bg-primary-container hover:text-on-primary"
                  }`}
                >
                  <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="p-gutter-lg border-t border-primary-container flex flex-col gap-gutter-sm">
          <p className="text-xs text-on-primary/70 break-all">{adminEmail}</p>
          <button
            type="button"
            onClick={() => void handleLogout()}
            disabled={loggingOut}
            className="w-full inline-flex items-center justify-center gap-2 px-gutter-md py-2 rounded-md border border-on-primary/30 text-on-primary text-sm font-bold hover:bg-primary-container cursor-pointer disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
              logout
            </span>
            <span>{loggingOut ? "Signing out..." : "Sign out"}</span>
          </button>
        </div>
      </aside>

      {/* Main content area — NO countdown widget */}
      <main className="flex-1 min-w-0 p-gutter-xl overflow-x-auto">
        <div className="max-w-7xl mx-auto">{children}</div>
      </main>
    </div>
  );
}
