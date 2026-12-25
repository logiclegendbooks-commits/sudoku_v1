"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { SITE_CONFIG } from "@/config/site";
import { OtpCodeInput } from "@/components/auth/OtpCodeInput";

type VerifyState = "default" | "error" | "expired" | "success";

function VerifyEmailInner() {
  const searchParams = useSearchParams();
  const email = (searchParams.get("email") || "").trim().toLowerCase();
  const initialResendNotice = searchParams.get("notice") === "resend";

  const [code, setCode] = useState("");
  const [state, setState] = useState<VerifyState>(initialResendNotice ? "error" : "default");
  const [errorMsg, setErrorMsg] = useState<string | null>(
    initialResendNotice
      ? "We could not send the email just now. Use Resend code below to try again."
      : null
  );
  const [submitting, setSubmitting] = useState(false);
  const [cooldownSec, setCooldownSec] = useState(initialResendNotice ? 0 : 30);
  const [resending, setResending] = useState(false);
  const [resendNotice, setResendNotice] = useState<string | null>(null);

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const t = setTimeout(() => setCooldownSec((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(t);
  }, [cooldownSec]);

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    if (!email) {
      setState("error");
      setErrorMsg("Missing email address. Please sign up again.");
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    setResendNotice(null);

    try {
      const res = await fetch("/api/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code }),
      });
      const data = (await res.json()) as { error?: string; code?: string };

      if (!res.ok) {
        if (data.code === "EXPIRED") {
          setState("expired");
        } else {
          setState("error");
        }
        setErrorMsg(data.error || "Verification failed.");
        setSubmitting(false);
        return;
      }

      setState("success");
      setSubmitting(false);
    } catch {
      setState("error");
      setErrorMsg("Network error. Please try again.");
      setSubmitting(false);
    }
  }

  async function handleResend() {
    if (!email || cooldownSec > 0 || resending) return;
    setResending(true);
    setErrorMsg(null);
    setResendNotice(null);

    try {
      const res = await fetch("/api/auth/resend-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json()) as {
        error?: string;
        retryAfterSec?: number;
      };

      if (!res.ok) {
        setState("error");
        setErrorMsg(data.error || "Could not resend code.");
        if (data.retryAfterSec) {
          setCooldownSec(data.retryAfterSec);
        }
        setResending(false);
        return;
      }

      setState("default");
      setCode("");
      setCooldownSec(30);
      setResendNotice("A new 6-digit code has been sent to your email.");
      setResending(false);
    } catch {
      setState("error");
      setErrorMsg("Network error. Please try again.");
      setResending(false);
    }
  }

  if (state === "success") {
    return (
      <section className="w-full max-w-lg bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col gap-gutter-lg text-center">
        <header className="flex flex-col items-center gap-gutter-md">
          <div className="w-16 h-16 rounded-full bg-success text-on-success flex items-center justify-center">
            <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
              check_circle
            </span>
          </div>
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
            Email verified
          </h1>
          <p className="font-body text-body-md text-on-surface-variant text-pretty">
            Your email is confirmed. You can now log in and start solving all 100 puzzles.
          </p>
        </header>

        <Link
          href="/login"
          className="w-full inline-flex items-center justify-center min-h-tap-target px-gutter-lg py-3 rounded-md bg-primary text-on-primary border-2 border-primary font-label text-label-lg hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change"
        >
          Continue to Log in
        </Link>
      </section>
    );
  }

  return (
    <section className="w-full max-w-lg bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col gap-gutter-lg text-center">
      <header className="flex flex-col items-center gap-gutter-md">
        <div
          className={`w-16 h-16 rounded-full flex items-center justify-center ${
            state === "expired"
              ? "bg-error-container text-error"
              : "bg-primary text-on-primary"
          }`}
        >
          <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
            {state === "expired" ? "schedule" : "mail"}
          </span>
        </div>

        <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">
          {state === "expired" ? "Code expired" : "Check your email"}
        </h1>

        <p className="font-body text-body-md text-on-surface-variant text-pretty">
          {state === "expired" ? (
            "Your 6-digit verification code has expired. Request a new code below."
          ) : (
            <>
              We sent a 6-digit code to{" "}
              <strong className="font-bold text-on-surface">
                {email || "your email address"}
              </strong>
              . Enter it below to verify your account.
            </>
          )}
        </p>
      </header>

      {(state === "error" || state === "expired") && errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-gutter-xs rounded-md border border-error bg-error-container px-gutter-md py-3 text-left text-body-md text-on-error-container"
        >
          <span className="material-symbols-outlined text-title-md shrink-0 mt-0.5" aria-hidden="true">
            error
          </span>
          <span>{errorMsg}</span>
        </div>
      )}

      {resendNotice && (
        <div
          role="status"
          className="flex items-center justify-center gap-gutter-xs rounded-md border border-success bg-success-container px-gutter-md py-3 text-body-md text-on-success-container"
        >
          <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
            check_circle
          </span>
          <span>{resendNotice}</span>
        </div>
      )}

      <form onSubmit={handleVerify} className="flex flex-col gap-gutter-lg">
        <OtpCodeInput
          value={code}
          onChange={setCode}
          hasError={state === "error" || state === "expired"}
          disabled={submitting}
        />

        <button
          type="submit"
          disabled={submitting || code.length !== 6}
          className="w-full inline-flex items-center justify-center min-h-tap-target px-gutter-lg py-3 rounded-md bg-primary text-on-primary border-2 border-primary font-label text-label-lg hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change disabled:opacity-60 cursor-pointer"
        >
          {submitting ? "Verifying..." : "Verify email"}
        </button>
      </form>

      <div className="flex flex-col items-center gap-gutter-xs pt-gutter-xs">
        <p className="font-body text-body-md text-on-surface-variant">
          Did not get the code?
          <button
            type="button"
            onClick={handleResend}
            disabled={cooldownSec > 0 || resending || !email}
            className={`inline-flex items-center font-label text-label-lg ml-1 tabular-nums ${
              cooldownSec > 0 || resending || !email
                ? "text-outline cursor-not-allowed"
                : "text-primary hover:underline underline-offset-4 cursor-pointer"
            }`}
          >
            {cooldownSec > 0
              ? `Resend code (${cooldownSec}s)`
              : resending
              ? "Sending..."
              : "Resend code"}
          </button>
        </p>

        <p className="font-body text-body-md text-on-surface-variant">
          Wrong email?
          <Link
            href="/signup"
            className="font-label text-label-lg text-primary hover:underline underline-offset-4 ml-1"
          >
            Change it
          </Link>
        </p>

        <p className="font-body text-body-md text-outline pt-gutter-xs">
          Check your spam folder too.
        </p>

        <p className="font-body text-body-md text-on-surface-variant">
          Need help?
          <a
            href={`mailto:${SITE_CONFIG.supportEmail}`}
            className="font-label text-label-lg text-primary hover:underline underline-offset-4 ml-1"
          >
            Contact us
          </a>
        </p>
      </div>
    </section>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="w-full max-w-lg bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-xl text-center font-body text-body-md text-on-surface-variant">
          Loading verification form...
        </div>
      }
    >
      <VerifyEmailInner />
    </Suspense>
  );
}
