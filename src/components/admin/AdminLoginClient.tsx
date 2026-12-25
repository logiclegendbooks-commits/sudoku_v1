"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BrandLogo } from "@/components/layout/BrandLogo";

interface AdminLoginClientProps {
  adminPath: string;
}

export function AdminLoginClient({ adminPath }: AdminLoginClientProps) {
  const router = useRouter();
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleRequestCode(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setLoading(true);
    try {
      const res = await fetch("/api/admin/auth/request-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setError(data.error || "Could not request sign-in code.");
        return;
      }
      setMessage(
        data.message ||
          "If that email is authorized for admin access, a 6-digit sign-in code has been sent."
      );
      setStep("code");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyCode(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/admin/auth/verify-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Invalid email or code.");
        return;
      }
      router.push(`/admin-portal/${adminPath}`);
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-primary flex items-center justify-center p-gutter-xl">
      <div className="w-full max-w-md bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-xl shadow-xl flex flex-col gap-gutter-lg">
        <div className="flex flex-col items-center text-center gap-gutter-xs">
          <BrandLogo href={`/admin-portal/${adminPath}/login`} size="md" />
          <span className="text-xs uppercase tracking-widest text-gold font-bold">
            Restricted Admin Sign-In
          </span>
        </div>

        {message && step === "code" && (
          <div className="rounded-md bg-gold-container/50 border border-accent px-gutter-md py-3 text-sm text-on-gold-container">
            {message}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-md bg-error-container border border-error px-gutter-md py-3 text-sm text-on-error-container flex items-center gap-2"
          >
            <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
              error
            </span>
            <span>{error}</span>
          </div>
        )}

        {step === "email" ? (
          <form onSubmit={handleRequestCode} className="flex flex-col gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md font-bold text-on-surface">
                Admin email
              </span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                placeholder="admin@example.com"
                className="w-full min-h-tap-target px-gutter-md py-3 rounded-md border border-outline-variant text-body-md"
              />
            </label>
            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-tap-target rounded-md bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container disabled:opacity-60 cursor-pointer"
            >
              {loading ? "Sending code..." : "Send 6-digit code"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyCode} className="flex flex-col gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md font-bold text-on-surface">
                6-digit verification code
              </span>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                required
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="000000"
                className="w-full min-h-tap-target px-gutter-md py-3 rounded-md border border-outline-variant font-mono text-title-lg tracking-[0.5em] text-center"
              />
            </label>

            <button
              type="submit"
              disabled={loading || code.length !== 6}
              className="w-full min-h-tap-target rounded-md bg-accent text-on-accent font-label text-label-lg hover:bg-secondary-container disabled:opacity-60 cursor-pointer"
            >
              {loading ? "Verifying..." : "Sign in to admin console"}
            </button>

            <button
              type="button"
              onClick={() => {
                setStep("email");
                setCode("");
                setError(null);
              }}
              className="text-sm text-primary underline underline-offset-4 cursor-pointer"
            >
              Use a different email
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
