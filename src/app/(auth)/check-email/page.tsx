"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

function CheckEmailInner() {
  const searchParams = useSearchParams();
  const email = (searchParams.get("email") || "").trim().toLowerCase();

  const [resending, setResending] = useState(false);
  const [resentSuccess, setResentSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleResend() {
    if (!email || resending) return;
    setResending(true);
    setError(null);
    setResentSuccess(false);

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Could not resend reset email.");
      } else {
        setResentSuccess(true);
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setResending(false);
    }
  }

  return (
    <section className="w-full max-w-lg bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col gap-gutter-lg text-center">
      <header className="flex flex-col items-center gap-gutter-md">
        <p className="font-label text-label-lg text-gold">
          Free to play. Win $1 BILLION.
        </p>

        <div className="w-16 h-16 rounded-full bg-success text-on-success flex items-center justify-center">
          <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
            mark_email_read
          </span>
        </div>

        <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
          Check your email
        </h1>

        <p className="font-body text-body-md text-on-surface-variant text-pretty">
          We sent a link to set a new password to{" "}
          {email ? <strong className="text-on-surface">{email}</strong> : "your email address"}.
          The link works for 1 hour.
        </p>

        <p className="font-body text-body-md text-outline">
          Can&apos;t find it? Look in your spam folder.
        </p>
      </header>

      <div className="flex flex-col gap-gutter-sm">
        <Link
          href="/login"
          className="w-full inline-flex items-center justify-center min-h-tap-target px-gutter-lg py-3 rounded-md bg-primary text-on-primary border-2 border-primary font-label text-label-lg hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change"
        >
          Back to Log in
        </Link>

        {email && (
          <button
            type="button"
            onClick={handleResend}
            disabled={resending}
            className="inline-flex items-center justify-center min-h-tap-target font-body text-body-md text-primary hover:underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-md disabled:opacity-60 cursor-pointer"
          >
            {resending ? "Sending..." : "Send the email again"}
          </button>
        )}

        {resentSuccess && (
          <p role="status" className="flex items-center justify-center gap-gutter-xs font-body text-body-md text-success">
            <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
              check_circle
            </span>
            <span>Email sent again. Please check your inbox.</span>
          </p>
        )}

        {error && (
          <p role="alert" className="flex items-center justify-center gap-gutter-xs font-body text-body-md text-error">
            <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
              error
            </span>
            <span>{error}</span>
          </p>
        )}
      </div>
    </section>
  );
}

export default function CheckEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="w-full max-w-lg bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-xl text-center font-body text-body-md text-on-surface-variant">
          Loading...
        </div>
      }
    >
      <CheckEmailInner />
    </Suspense>
  );
}
