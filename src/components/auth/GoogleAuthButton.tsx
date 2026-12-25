"use client";

import { useState } from "react";

interface GoogleAuthButtonProps {
  countryCode?: string;
  nextPath?: string;
}

export function GoogleAuthButton({
  countryCode,
  nextPath = "/dashboard",
}: GoogleAuthButtonProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleGoogleSignIn() {
    setLoading(true);
    setError(null);
    try {
      const { createSupabaseBrowserClient } = await import("@/lib/supabase/client");
      const supabase = createSupabaseBrowserClient();
      const callbackUrl = new URL("/api/auth/callback", window.location.origin);
      callbackUrl.searchParams.set("next", nextPath);
      if (countryCode) {
        callbackUrl.searchParams.set("country", countryCode);
      }

      const { error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: callbackUrl.toString(),
        },
      });

      if (oauthErr) {
        setError(oauthErr.message);
        setLoading(false);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Google sign-in is not configured yet."
      );
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-gutter-xs">
      <button
        type="button"
        onClick={handleGoogleSignIn}
        disabled={loading}
        className="w-full inline-flex items-center justify-center gap-gutter-sm min-h-tap-target px-gutter-lg py-3 rounded-md bg-surface-container-lowest text-on-surface border border-outline-variant font-label text-label-lg hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change disabled:opacity-60 cursor-pointer"
      >
        <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.22 1.16-3.24 0-5.99-2.19-6.97-5.13H1.05v3.14C3.06 21.17 7.21 24 12 24z"
          />
          <path
            fill="#FBBC05"
            d="M5.03 14.02c-.25-.73-.39-1.51-.39-2.32s.14-1.59.39-2.32V6.24H1.05C.38 7.58 0 9.09 0 10.7s.38 3.12 1.05 4.46l3.98-3.14z"
          />
          <path
            fill="#EA4335"
            d="M12 4.75c1.79 0 3.4.62 4.67 1.82l3.5-3.5C18.07 1.19 15.3 0 12 0 7.21 0 3.06 2.83 1.05 6.84l3.98 3.14c.98-2.94 3.73-5.23 6.97-5.23z"
          />
        </svg>
        <span>{loading ? "Redirecting to Google..." : "Continue with Google"}</span>
      </button>
      {error && (
        <p role="alert" className="text-sm text-error text-center">
          {error}
        </p>
      )}
    </div>
  );
}
