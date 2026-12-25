"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json()) as { error?: string };

      if (!res.ok) {
        setError(
          data.error ||
            "We could not find an account with this email. Check the spelling or sign up."
        );
        setSubmitting(false);
        return;
      }

      router.push(`/check-email?email=${encodeURIComponent(email.trim().toLowerCase())}`);
    } catch {
      setError("Network error. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <section className="w-full max-w-lg bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col gap-gutter-lg">
      <header className="flex flex-col gap-gutter-xs text-center">
        <p className="font-label text-label-lg text-gold">
          Free to play. Win $1 BILLION.
        </p>
        <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
          Forgot your password?
        </h1>
        <p className="font-body text-body-md text-on-surface-variant text-pretty">
          Enter your email and we will send you a link to set a new one.
        </p>
      </header>

      <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md" noValidate>
        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="reset-email" className="font-label text-label-lg text-on-surface">
            Email
          </label>
          <input
            id="reset-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@email.com"
            autoComplete="email"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "reset-email-error" : undefined}
            className={`w-full min-h-tap-target px-gutter-md py-3 rounded-md bg-surface-container-lowest text-body-md text-on-surface placeholder:text-outline focus:outline-none ${
              error
                ? "border-2 border-error focus:border-error focus:ring-2 focus:ring-error/20"
                : "border border-outline-variant focus:border-primary focus:ring-2 focus:ring-primary/20"
            }`}
          />
          {error && (
            <p
              id="reset-email-error"
              role="alert"
              className="flex items-start gap-gutter-xs font-body text-body-md text-error pt-1"
            >
              <span className="material-symbols-outlined text-title-md shrink-0 mt-0.5" aria-hidden="true">
                error
              </span>
              <span>{error}</span>
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full inline-flex items-center justify-center min-h-tap-target px-gutter-lg py-3 rounded-md bg-primary text-on-primary border-2 border-primary font-label text-label-lg hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change disabled:opacity-60 cursor-pointer"
        >
          {submitting ? "Sending..." : "Send reset link"}
        </button>
      </form>

      <div className="text-center pt-gutter-xs">
        <Link
          href="/login"
          className="inline-flex items-center justify-center min-h-tap-target font-body text-body-md text-primary hover:underline underline-offset-4"
        >
          Back to Log in
        </Link>
      </div>
    </section>
  );
}
