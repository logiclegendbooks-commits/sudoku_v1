"use client";

import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

type ResetState = "default" | "error" | "expired" | "success";

function passwordStrengthScore(pw: string): number {
  if (!pw) return 0;
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw) || pw.length >= 12) score += 1;
  return score;
}

function ResetPasswordInner() {
  const searchParams = useSearchParams();
  const tokenHash = searchParams.get("token_hash") || "";
  const urlState = searchParams.get("state");

  const initialState: ResetState =
    urlState === "expired"
      ? "expired"
      : urlState === "success"
      ? "success"
      : !tokenHash && urlState !== "preview"
      ? "expired"
      : "default";

  const [state, setState] = useState<ResetState>(initialState);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const strength = useMemo(() => passwordStrengthScore(newPassword), [newPassword]);
  const strengthLabel =
    newPassword.length === 0
      ? "At least 8 characters"
      : strength <= 1
      ? "Weak"
      : strength === 2
      ? "Fair"
      : strength === 3
      ? "Good"
      : "Strong";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (newPassword.length < 8) {
      setState("error");
      setErrorMsg("Password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setState("error");
      setErrorMsg("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tokenHash,
          password: newPassword,
          confirmPassword,
        }),
      });
      const data = (await res.json()) as { error?: string; code?: string };

      if (!res.ok) {
        if (data.code === "EXPIRED") {
          setState("expired");
        } else {
          setState("error");
        }
        setErrorMsg(data.error || "Could not update password.");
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

  if (state === "expired") {
    return (
      <section className="w-full max-w-lg bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col gap-gutter-lg text-center">
        <header className="flex flex-col items-center gap-gutter-md">
          <span className="w-14 h-14 rounded-full bg-error-container text-error flex items-center justify-center">
            <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
              link_off
            </span>
          </span>
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
            This link has expired
          </h1>
          <p className="font-body text-body-md text-on-surface-variant text-pretty">
            {errorMsg ||
              "Password reset links work for 1 hour and can only be used once. Request a new link to continue."}
          </p>
        </header>

        <div className="flex flex-col gap-gutter-sm">
          <Link
            href="/forgot-password"
            className="w-full inline-flex items-center justify-center min-h-tap-target px-gutter-lg py-3 rounded-md bg-primary text-on-primary border-2 border-primary font-label text-label-lg hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change"
          >
            Request a new reset link
          </Link>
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

  if (state === "success") {
    return (
      <section className="w-full max-w-lg bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col gap-gutter-lg text-center">
        <header className="flex flex-col items-center gap-gutter-md">
          <span className="w-16 h-16 rounded-full bg-success text-on-success flex items-center justify-center">
            <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
              check_circle
            </span>
          </span>
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
            Password updated
          </h1>
          <p className="font-body text-body-md text-on-surface-variant text-pretty">
            Your new password is saved. You can now log in with it.
          </p>
        </header>

        <Link
          href="/login"
          className="w-full inline-flex items-center justify-center min-h-tap-target px-gutter-lg py-3 rounded-md bg-primary text-on-primary border-2 border-primary font-label text-label-lg hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change"
        >
          Log in
        </Link>
      </section>
    );
  }

  return (
    <section className="w-full max-w-lg bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col gap-gutter-lg">
      <header className="flex flex-col items-center gap-gutter-sm text-center">
        <span className="w-14 h-14 rounded-full bg-primary/10 text-primary flex items-center justify-center">
          <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
            lock
          </span>
        </span>
        <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">
          Set a new password
        </h1>
        <p className="font-body text-body-md text-on-surface-variant text-pretty">
          Choose a password you have not used here before.
        </p>
      </header>

      {state === "error" && errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-gutter-xs rounded-md border border-error bg-error-container px-gutter-md py-3 text-body-md text-on-error-container"
        >
          <span className="material-symbols-outlined text-title-md shrink-0 mt-0.5" aria-hidden="true">
            error
          </span>
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md" noValidate>
        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="new-password" className="font-label text-label-lg text-on-surface">
            New password
          </label>
          <div className="relative flex items-center">
            <input
              id="new-password"
              name="newPassword"
              type={showNew ? "text" : "password"}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="At least 8 characters"
              className="w-full min-h-tap-target pl-gutter-md pr-12 py-3 rounded-md bg-surface-container-lowest border border-outline-variant font-body text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowNew((prev) => !prev)}
              aria-label={showNew ? "Hide password" : "Show password"}
              className="absolute right-1 inline-flex items-center justify-center min-h-tap-target min-w-tap-target rounded-md text-on-surface-variant hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                {showNew ? "visibility_off" : "visibility"}
              </span>
            </button>
          </div>
          <div className="flex items-center justify-between gap-gutter-sm pt-1">
            <div className="flex-1 grid grid-cols-4 gap-1" aria-hidden="true">
              {[1, 2, 3, 4].map((bar) => (
                <span
                  key={bar}
                  className={`h-1.5 rounded-full ${
                    strength >= bar
                      ? strength <= 1
                        ? "bg-error"
                        : strength === 2
                        ? "bg-accent"
                        : "bg-success"
                      : "bg-surface-container-high"
                  }`}
                />
              ))}
            </div>
            <span className="font-body text-label-md text-on-surface-variant whitespace-nowrap">
              {strengthLabel}
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="confirm-password" className="font-label text-label-lg text-on-surface">
            Confirm new password
          </label>
          <div className="relative flex items-center">
            <input
              id="confirm-password"
              name="confirmPassword"
              type={showConfirm ? "text" : "password"}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter your new password"
              className="w-full min-h-tap-target pl-gutter-md pr-12 py-3 rounded-md bg-surface-container-lowest border border-outline-variant font-body text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowConfirm((prev) => !prev)}
              aria-label={showConfirm ? "Hide confirm password" : "Show confirm password"}
              className="absolute right-1 inline-flex items-center justify-center min-h-tap-target min-w-tap-target rounded-md text-on-surface-variant hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                {showConfirm ? "visibility_off" : "visibility"}
              </span>
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full inline-flex items-center justify-center min-h-tap-target px-gutter-lg py-3 rounded-md bg-primary text-on-primary border-2 border-primary font-label text-label-lg hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change disabled:opacity-60 cursor-pointer"
        >
          {submitting ? "Updating..." : "Update password"}
        </button>
      </form>
    </section>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="w-full max-w-lg bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-xl text-center font-body text-body-md text-on-surface-variant">
          Loading...
        </div>
      }
    >
      <ResetPasswordInner />
    </Suspense>
  );
}
