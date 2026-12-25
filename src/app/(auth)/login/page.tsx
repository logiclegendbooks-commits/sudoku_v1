"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { GoogleAuthButton } from "@/components/auth/GoogleAuthButton";

export default function LogInPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        requiresVerification?: boolean;
        email?: string;
        error?: string;
      };

      if (res.status === 403 && data.requiresVerification) {
        const target = data.email || email.trim().toLowerCase();
        router.push(`/verify-email?email=${encodeURIComponent(target)}`);
        return;
      }

      if (!res.ok) {
        setError(data.error || "Email or password is incorrect.");
        setSubmitting(false);
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <section className="w-full max-w-lg bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col gap-gutter-lg">
      <header className="flex flex-col gap-gutter-xs text-center">
        <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
          Log in
        </h1>
        <p className="font-body text-body-md text-on-surface-variant">
          Welcome back. Log in to upload finished puzzle pages and check your status.
        </p>
      </header>

      <GoogleAuthButton />

      <div className="flex items-center gap-gutter-md">
        <div className="flex-1 h-px bg-outline-variant" />
        <span className="font-body text-body-md text-on-surface-variant">
          or log in with email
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
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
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

        <div className="flex flex-col gap-gutter-xs">
          <div className="flex items-center justify-between gap-gutter-sm">
            <label htmlFor="login-password" className="font-label text-label-lg text-on-surface">
              Password
            </label>
            <Link
              href="/forgot-password"
              className="inline-flex items-center min-h-tap-target font-body text-body-md text-primary hover:underline underline-offset-4"
            >
              Forgot your password?
            </Link>
          </div>
          <div className="relative flex items-center">
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              autoComplete="current-password"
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

        <button
          type="submit"
          disabled={submitting}
          className="w-full inline-flex items-center justify-center min-h-tap-target px-gutter-lg py-3 rounded-md bg-primary text-on-primary border-2 border-primary font-label text-label-lg hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change disabled:opacity-60 cursor-pointer"
        >
          {submitting ? "Logging in..." : "Log in"}
        </button>
      </form>

      <div className="text-center pt-gutter-xs">
        <Link
          href="/signup"
          className="inline-flex items-center justify-center min-h-tap-target font-body text-body-md text-primary hover:underline underline-offset-4"
        >
          Don&apos;t have an account? Sign up
        </Link>
      </div>
    </section>
  );
}
