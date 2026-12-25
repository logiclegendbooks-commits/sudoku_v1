"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { COUNTRY_OPTIONS } from "@/config/countries";
import { GoogleAuthButton } from "@/components/auth/GoogleAuthButton";
import { TurnstileWidget } from "@/components/auth/TurnstileWidget";

export default function SignUpPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [countryCode, setCountryCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [emailExists, setEmailExists] = useState(false);

  const handleTurnstile = useCallback((token: string) => {
    setTurnstileToken(token);
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setEmailExists(false);
    setSubmitting(true);

    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          countryCode,
          password,
          confirmPassword,
          turnstileToken,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        code?: string;
        email?: string;
        emailWarning?: string;
      };

      if (!res.ok) {
        if (data.code === "EMAIL_EXISTS" || res.status === 409) {
          setEmailExists(true);
          setError("An account with this email exists.");
        } else {
          setError(data.error || "Could not create your account. Please try again.");
        }
        setSubmitting(false);
        return;
      }

      const targetEmail = data.email || email.trim().toLowerCase();
      const params = new URLSearchParams({ email: targetEmail });
      if (data.emailWarning) {
        params.set("notice", "resend");
      }
      router.push(`/verify-email?${params.toString()}`);
    } catch {
      setError("Network error. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <section className="w-full max-w-lg bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col gap-gutter-lg">
      <header className="flex flex-col gap-gutter-xs text-center">
        <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
          Sign up
        </h1>
        <p className="font-body text-body-md text-on-surface-variant">
          Create your free account to play Billionaire by Sudoku.
        </p>
      </header>

      <GoogleAuthButton countryCode={countryCode || undefined} />

      <div className="flex items-center gap-gutter-md">
        <div className="flex-1 h-px bg-outline-variant" />
        <span className="font-body text-body-md text-on-surface-variant">
          or sign up with email
        </span>
        <div className="flex-1 h-px bg-outline-variant" />
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-gutter-xs rounded-md border border-error bg-error-container px-gutter-md py-3 text-body-md text-on-error-container"
        >
          <span className="material-symbols-outlined text-title-md shrink-0 mt-0.5" aria-hidden="true">
            error
          </span>
          <span>
            {error}{" "}
            {emailExists && (
              <Link href="/login" className="font-bold underline underline-offset-4">
                Log in
              </Link>
            )}
          </span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-lg text-on-surface">Name</span>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your full name"
            autoComplete="name"
            className="w-full min-h-tap-target px-gutter-md py-3 rounded-md bg-surface-container-lowest border border-outline-variant text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
          />
        </label>

        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-lg text-on-surface">Email</span>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@email.com"
            autoComplete="email"
            className="w-full min-h-tap-target px-gutter-md py-3 rounded-md bg-surface-container-lowest border border-outline-variant text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
          />
        </label>

        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-lg text-on-surface">Country</span>
          <select
            required
            value={countryCode}
            onChange={(e) => setCountryCode(e.target.value)}
            className="w-full min-h-tap-target px-gutter-md py-3 rounded-md bg-surface-container-lowest border border-outline-variant text-body-md text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
          >
            <option value="">Select your country</option>
            {COUNTRY_OPTIONS.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </select>
        </label>

        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="signup-password" className="font-label text-label-lg text-on-surface">
            Password
          </label>
          <div className="relative flex items-center">
            <input
              id="signup-password"
              type={showPassword ? "text" : "password"}
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Create a password (min 8 characters)"
              autoComplete="new-password"
              className="w-full min-h-tap-target pl-gutter-md pr-12 py-3 rounded-md bg-surface-container-lowest border border-outline-variant text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-1 inline-flex items-center justify-center min-h-tap-target min-w-tap-target rounded-md text-on-surface-variant hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                {showPassword ? "visibility_off" : "visibility"}
              </span>
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-gutter-xs">
          <label
            htmlFor="signup-confirm-password"
            className="font-label text-label-lg text-on-surface"
          >
            Confirm password
          </label>
          <div className="relative flex items-center">
            <input
              id="signup-confirm-password"
              type={showConfirmPassword ? "text" : "password"}
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Type your password again"
              autoComplete="new-password"
              className="w-full min-h-tap-target pl-gutter-md pr-12 py-3 rounded-md bg-surface-container-lowest border border-outline-variant text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword((prev) => !prev)}
              aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
              className="absolute right-1 inline-flex items-center justify-center min-h-tap-target min-w-tap-target rounded-md text-on-surface-variant hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                {showConfirmPassword ? "visibility_off" : "visibility"}
              </span>
            </button>
          </div>
        </div>

        <TurnstileWidget onToken={handleTurnstile} />

        <button
          type="submit"
          disabled={submitting}
          className="w-full inline-flex items-center justify-center min-h-tap-target px-gutter-lg py-3 rounded-md bg-primary text-on-primary border-2 border-primary font-label text-label-lg hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change disabled:opacity-60 cursor-pointer"
        >
          {submitting ? "Creating account..." : "Sign up"}
        </button>
      </form>

      <div className="text-center pt-gutter-xs">
        <Link
          href="/login"
          className="inline-flex items-center justify-center min-h-tap-target font-body text-body-md text-primary hover:underline underline-offset-4"
        >
          Already have an account? Log in
        </Link>
      </div>
    </section>
  );
}
