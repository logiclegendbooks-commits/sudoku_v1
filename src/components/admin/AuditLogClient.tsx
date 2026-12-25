"use client";

import { useEffect, useState, useCallback } from "react";

interface AuditRow {
  id: string;
  admin_email: string;
  action: string;
  target_type: string | null;
  target_id: string | null;
  details: Record<string, unknown>;
  ip_address: string | null;
  created_at: string;
}

export function AuditLogClient() {
  const [logs, setLogs] = useState<AuditRow[]>([]);
  const [action, setAction] = useState("all");
  const [adminEmail, setAdminEmail] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (action !== "all") params.set("action", action);
      if (adminEmail.trim()) params.set("adminEmail", adminEmail.trim());
      const res = await fetch(`/api/admin/audit-log?${params.toString()}`);
      const data = (await res.json()) as { logs?: AuditRow[] };
      setLogs(data.logs || []);
    } finally {
      setLoading(false);
    }
  }, [action, adminEmail]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="flex flex-col gap-gutter-lg">
      <header>
        <h1 className="font-headline text-headline-lg text-primary">Audit log</h1>
        <p className="text-body-md text-on-surface-variant">
          Read-only, append-only record of every admin action. Rows cannot be edited or deleted.
        </p>
      </header>

      <div className="flex items-center gap-gutter-md">
        <select
          value={action}
          onChange={(e) => setAction(e.target.value)}
          className="min-h-tap-target px-3 rounded-md border border-outline-variant bg-surface-container-lowest text-sm"
        >
          <option value="all">All actions</option>
          <option value="admin_login">admin_login</option>
          <option value="admin_logout">admin_logout</option>
          <option value="proof_approved">proof_approved</option>
          <option value="proof_rejected">proof_rejected</option>
          <option value="puzzle_updated">puzzle_updated</option>
          <option value="solutions_imported">solutions_imported</option>
          <option value="submissions_exported_csv">submissions_exported_csv</option>
          <option value="match_run_executed">match_run_executed</option>
          <option value="winner_verification_updated">winner_verification_updated</option>
          <option value="results_declared">results_declared</option>
        </select>

        <input
          type="text"
          value={adminEmail}
          onChange={(e) => setAdminEmail(e.target.value)}
          placeholder="Filter by admin email"
          className="min-h-tap-target px-3 rounded-md border border-outline-variant bg-surface-container-lowest text-sm w-64"
        />
      </div>

      <div className="bg-surface-container-lowest border border-outline-variant rounded-md overflow-hidden">
        {loading ? (
          <p className="p-gutter-lg text-sm text-outline">Loading audit log...</p>
        ) : logs.length === 0 ? (
          <p className="p-gutter-lg text-sm text-outline">No log entries found.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="bg-surface-container-low border-b border-outline-variant">
              <tr>
                <th className="p-3 font-bold">Time</th>
                <th className="p-3 font-bold">Admin</th>
                <th className="p-3 font-bold">Action</th>
                <th className="p-3 font-bold">Target</th>
                <th className="p-3 font-bold">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="p-3 text-xs font-mono whitespace-nowrap">
                    {new Date(l.created_at).toLocaleString()}
                  </td>
                  <td className="p-3 text-xs">{l.admin_email}</td>
                  <td className="p-3 font-mono text-xs font-bold">{l.action}</td>
                  <td className="p-3 text-xs text-outline">
                    {l.target_type ? `${l.target_type}:${l.target_id || ""}` : "—"}
                  </td>
                  <td className="p-3 text-xs font-mono text-on-surface-variant break-all">
                    {JSON.stringify(l.details)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
