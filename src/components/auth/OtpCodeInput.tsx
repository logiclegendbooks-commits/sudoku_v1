"use client";

import { useRef } from "react";

interface OtpCodeInputProps {
  value: string;
  onChange: (next: string) => void;
  hasError?: boolean;
  disabled?: boolean;
}

export function OtpCodeInput({
  value,
  onChange,
  hasError = false,
  disabled = false,
}: OtpCodeInputProps) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] ?? "");

  function updateAt(index: number, char: string) {
    const clean = char.replace(/\D/g, "").slice(0, 1);
    const next = [...digits];
    next[index] = clean;
    onChange(next.join(""));
    if (clean && index < 5) {
      refs.current[index + 1]?.focus();
    }
  }

  function handleKeyDown(index: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && !digits[index] && index > 0) {
      refs.current[index - 1]?.focus();
    }
  }

  function handlePaste(e: React.ClipboardEvent<HTMLInputElement>) {
    const pasted = e.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    onChange(pasted);
    const focusIdx = Math.min(pasted.length, 5);
    refs.current[focusIdx]?.focus();
  }

  const borderClass = hasError
    ? "border-2 border-error focus:border-error focus:ring-error/20"
    : "border-2 border-outline-variant focus:border-primary focus:ring-primary/20";

  return (
    <fieldset className="flex flex-col gap-gutter-sm">
      <legend className="sr-only">6-digit verification code</legend>
      <div className="grid grid-cols-6 gap-2 sm:gap-gutter-sm max-w-sm mx-auto w-full">
        {digits.map((digit, idx) => (
          <input
            key={idx}
            ref={(el) => {
              refs.current[idx] = el;
            }}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={1}
            autoComplete={idx === 0 ? "one-time-code" : "off"}
            aria-label={`Digit ${idx + 1}`}
            value={digit}
            disabled={disabled}
            onChange={(e) => updateAt(idx, e.target.value)}
            onKeyDown={(e) => handleKeyDown(idx, e)}
            onPaste={handlePaste}
            className={`w-full h-12 sm:h-14 text-center font-mono text-title-lg tabular-nums rounded-md bg-surface-container-lowest text-on-surface focus:ring-2 focus:outline-none ${borderClass}`}
          />
        ))}
      </div>
    </fieldset>
  );
}
