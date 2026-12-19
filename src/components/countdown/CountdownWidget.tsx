"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { WIDGET_COPY } from "@/content/legal/widget-copy";

interface CountdownWidgetProps {
  initialServerNowMs: number;
  contestCloseAtMs: number;
}

interface TimeParts {
  days: string;
  hours: string;
  mins: string;
  secs: string;
  isClosed: boolean;
}

const STORAGE_KEY = "winbysudoku.floatingTimerPos";

function computeParts(remainingMs: number): TimeParts {
  if (remainingMs <= 0) {
    return { days: "00", hours: "00", mins: "00", secs: "00", isClosed: true };
  }
  const totalSecs = Math.floor(remainingMs / 1000);
  const days = Math.floor(totalSecs / 86400);
  const hours = Math.floor((totalSecs % 86400) / 3600);
  const mins = Math.floor((totalSecs % 3600) / 60);
  const secs = totalSecs % 60;

  return {
    days: String(days).padStart(2, "0"),
    hours: String(hours).padStart(2, "0"),
    mins: String(mins).padStart(2, "0"),
    secs: String(secs).padStart(2, "0"),
    isClosed: false,
  };
}

export function CountdownWidget({
  initialServerNowMs,
  contestCloseAtMs,
}: CountdownWidgetProps) {
  const heroRef = useRef<HTMLDivElement>(null);
  const floatingRef = useRef<HTMLDivElement>(null);
  const offsetMsRef = useRef<number>(initialServerNowMs - Date.now());
  const closeAtRef = useRef<number>(contestCloseAtMs);
  const prevSecRef = useRef<string | null>(null);

  const [parts, setParts] = useState<TimeParts>(() =>
    computeParts(Math.max(0, contestCloseAtMs - initialServerNowMs))
  );
  const [tickKey, setTickKey] = useState(0);
  const [floatingVisible, setFloatingVisible] = useState(false);
  const [dragPos, setDragPos] = useState<{ left: number; top: number } | null>(null);
  const dragStateRef = useRef<{
    dragging: boolean;
    startX: number;
    startY: number;
    boxStartLeft: number;
    boxStartTop: number;
  }>({
    dragging: false,
    startX: 0,
    startY: 0,
    boxStartLeft: 0,
    boxStartTop: 0,
  });

  // Sync authoritative time from /api/time on mount (never trust device clock)
  useEffect(() => {
    let cancelled = false;
    async function syncServerTime() {
      try {
        const reqStarted = Date.now();
        const res = await fetch("/api/time", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as {
          serverNowMs: number;
          contestCloseAtMs: number;
        };
        if (cancelled) return;
        const rttHalf = Math.round((Date.now() - reqStarted) / 2);
        offsetMsRef.current = data.serverNowMs + rttHalf - Date.now();
        closeAtRef.current = data.contestCloseAtMs;
        const next = computeParts(
          Math.max(0, closeAtRef.current - (Date.now() + offsetMsRef.current))
        );
        setParts(next);
      } catch {
        // Keep initial SSR server offset if offline
      }
    }
    syncServerTime();
    return () => {
      cancelled = true;
    };
  }, []);

  // Tick every second using server-adjusted clock
  useEffect(() => {
    const interval = setInterval(() => {
      const serverNow = Date.now() + offsetMsRef.current;
      const next = computeParts(Math.max(0, closeAtRef.current - serverNow));
      if (prevSecRef.current !== null && prevSecRef.current !== next.secs) {
        setTickKey((k) => k + 1);
      }
      prevSecRef.current = next.secs;
      setParts(next);
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Restore saved floating position from localStorage
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { left?: unknown; top?: unknown };
      if (typeof parsed.left === "number" && typeof parsed.top === "number") {
        const clampedLeft = Math.min(
          Math.max(8, parsed.left),
          Math.max(8, window.innerWidth - 260)
        );
        const clampedTop = Math.min(
          Math.max(8, parsed.top),
          Math.max(8, window.innerHeight - 90)
        );
        setDragPos({ left: clampedLeft, top: clampedTop });
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Show floating widget ONLY when hero countdown scrolls out of view
  useEffect(() => {
    const target = heroRef.current;
    if (!target || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setFloatingVisible(!entry.isIntersecting);
        }
      },
      { threshold: 0.05 }
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest("a")) return;
    const box = floatingRef.current;
    if (!box) return;
    const rect = box.getBoundingClientRect();
    dragStateRef.current = {
      dragging: true,
      startX: e.clientX,
      startY: e.clientY,
      boxStartLeft: rect.left,
      boxStartTop: rect.top,
    };
    setDragPos({ left: rect.left, top: rect.top });
    box.setPointerCapture(e.pointerId);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const ds = dragStateRef.current;
    const box = floatingRef.current;
    if (!ds.dragging || !box) return;
    const maxLeft = Math.max(8, window.innerWidth - box.offsetWidth - 8);
    const maxTop = Math.max(8, window.innerHeight - box.offsetHeight - 8);
    const nextLeft = Math.min(
      Math.max(8, ds.boxStartLeft + (e.clientX - ds.startX)),
      maxLeft
    );
    const nextTop = Math.min(
      Math.max(8, ds.boxStartTop + (e.clientY - ds.startY)),
      maxTop
    );
    setDragPos({ left: nextLeft, top: nextTop });
  }

  function handlePointerUp() {
    if (!dragStateRef.current.dragging) return;
    dragStateRef.current.dragging = false;
    if (dragPos) {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(dragPos));
      } catch {
        // Ignore storage errors
      }
    }
  }

  return (
    <>
      {/* State 1: Main Hero Countdown Timer (Square Sudoku Cell Tiles) */}
      <div ref={heroRef} id="hero-main-timer" className="flex flex-col gap-gutter-sm self-start">
        <p className="font-body text-body-md font-bold text-accent">
          {WIDGET_COPY.heroHeading}
        </p>

        {parts.isClosed ? (
          <div className="flex items-center gap-gutter-md px-gutter-md py-gutter-sm border-2 border-accent rounded-sm bg-surface-container-lowest shadow-md">
            <span className="font-body text-body-lg font-bold text-primary">
              {WIDGET_COPY.closedLabel}
            </span>
            <Link
              href="/results"
              className="font-label text-label-lg text-primary underline underline-offset-4 hover:text-gold"
            >
              {WIDGET_COPY.closedLinkLabel}
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-4 gap-2 sm:gap-2.5">
            <div className="w-[74px] h-[74px] sm:w-20 sm:h-20 bg-surface-container-lowest border-2 border-accent rounded-sm flex flex-col items-center justify-center shadow-md">
              <span className="font-mono text-headline-md sm:text-headline-lg font-bold text-primary leading-none tabular-nums">
                {parts.days}
              </span>
              <span className="font-label text-[10px] tracking-wider text-on-surface-variant uppercase mt-1 leading-none">
                DAYS
              </span>
            </div>
            <div className="w-[74px] h-[74px] sm:w-20 sm:h-20 bg-surface-container-lowest border-2 border-accent rounded-sm flex flex-col items-center justify-center shadow-md">
              <span className="font-mono text-headline-md sm:text-headline-lg font-bold text-primary leading-none tabular-nums">
                {parts.hours}
              </span>
              <span className="font-label text-[10px] tracking-wider text-on-surface-variant uppercase mt-1 leading-none">
                HOURS
              </span>
            </div>
            <div className="w-[74px] h-[74px] sm:w-20 sm:h-20 bg-surface-container-lowest border-2 border-accent rounded-sm flex flex-col items-center justify-center shadow-md">
              <span className="font-mono text-headline-md sm:text-headline-lg font-bold text-primary leading-none tabular-nums">
                {parts.mins}
              </span>
              <span className="font-label text-[10px] tracking-wider text-on-surface-variant uppercase mt-1 leading-none">
                MINUTES
              </span>
            </div>
            <div
              key={`hero-tile-${tickKey}`}
              className="w-[74px] h-[74px] sm:w-20 sm:h-20 bg-surface-container-lowest border-2 border-accent rounded-sm flex flex-col items-center justify-center shadow-md sec-tile-flash"
            >
              <span
                key={`hero-digit-${tickKey}`}
                className="font-mono text-headline-md sm:text-headline-lg font-bold text-primary leading-none tabular-nums sec-tick-animate"
              >
                {parts.secs}
              </span>
              <span className="font-label text-[10px] tracking-wider text-primary uppercase mt-1 leading-none font-bold">
                SECONDS
              </span>
            </div>
          </div>
        )}
      </div>

      {/* State 2: Floating Countdown Widget (Draggable, LocalStorage Position, Fade-and-Slide on Scroll) */}
      <div
        ref={floatingRef}
        id="countdown-floating"
        role="region"
        aria-label="Floating submission countdown"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={
          dragPos
            ? {
                left: `${dragPos.left}px`,
                top: `${dragPos.top}px`,
                transform: "none",
                opacity: floatingVisible ? 1 : 0,
                visibility: floatingVisible ? "visible" : "hidden",
                pointerEvents: floatingVisible ? "auto" : "none",
              }
            : undefined
        }
        className={`fixed z-40 bg-primary text-on-primary border border-accent rounded-md countdown-glow-pulse px-3 py-2 flex flex-wrap md:flex-nowrap items-center justify-center gap-2 md:gap-3 cursor-grab active:cursor-grabbing select-none touch-none max-w-[calc(100vw-24px)] ${
          dragPos
            ? "transition-opacity duration-200"
            : `top-1/2 left-1/2 floating-widget-transition ${
                floatingVisible ? "floating-visible" : "floating-hidden"
              }`
        }`}
      >
        <div className="hidden sm:flex items-center gap-1.5 shrink-0">
          <span
            className="material-symbols-outlined text-accent/80 text-title-md shrink-0"
            aria-hidden="true"
            title="Drag to move"
          >
            drag_indicator
          </span>
          <span
            className="material-symbols-outlined text-accent text-title-md shrink-0"
            aria-hidden="true"
          >
            grid_on
          </span>
        </div>

        <p className="font-headline text-sm md:text-body-md font-bold text-on-primary whitespace-nowrap">
          <span className="text-accent">{WIDGET_COPY.floatingPrefix}</span>{" "}
          {WIDGET_COPY.floatingMessage}
        </p>

        {parts.isClosed ? (
          <div className="flex items-center gap-2 py-0.5 shrink-0">
            <span className="font-body text-body-md font-bold text-on-primary whitespace-nowrap">
              {WIDGET_COPY.closedLabel}
            </span>
            <Link
              href="/results"
              className="font-label text-label-lg text-accent underline underline-offset-4 whitespace-nowrap hover:text-secondary-container"
            >
              {WIDGET_COPY.closedLinkLabel}
            </Link>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="flex flex-col items-center">
              <span className="bg-accent text-on-accent font-mono text-sm md:text-body-md font-bold px-2 py-1 rounded-sm leading-none tabular-nums min-w-9 text-center">
                {parts.days}
              </span>
              <span className="font-label text-[9px] text-on-primary-container mt-0.5 leading-none">
                Days
              </span>
            </div>
            <span className="font-mono text-body-md font-bold text-accent -mt-2">:</span>
            <div className="flex flex-col items-center">
              <span className="bg-accent text-on-accent font-mono text-sm md:text-body-md font-bold px-2 py-1 rounded-sm leading-none tabular-nums min-w-8 text-center">
                {parts.hours}
              </span>
              <span className="font-label text-[9px] text-on-primary-container mt-0.5 leading-none">
                Hours
              </span>
            </div>
            <span className="font-mono text-body-md font-bold text-accent -mt-2">:</span>
            <div className="flex flex-col items-center">
              <span className="bg-accent text-on-accent font-mono text-sm md:text-body-md font-bold px-2 py-1 rounded-sm leading-none tabular-nums min-w-8 text-center">
                {parts.mins}
              </span>
              <span className="font-label text-[9px] text-on-primary-container mt-0.5 leading-none">
                Mins
              </span>
            </div>
            <span className="font-mono text-body-md font-bold text-accent -mt-2">:</span>
            <div
              key={`float-tile-${tickKey}`}
              className="flex flex-col items-center rounded-sm sec-tile-flash"
            >
              <span
                key={`float-digit-${tickKey}`}
                className="bg-accent text-on-accent font-mono text-sm md:text-body-md font-bold px-2 py-1 rounded-sm leading-none tabular-nums min-w-8 text-center sec-tick-animate"
              >
                {parts.secs}
              </span>
              <span className="font-label text-[9px] text-on-primary-container mt-0.5 leading-none">
                Secs
              </span>
            </div>
          </div>
        )}

        <Link
          href="/signup"
          className="inline-flex items-center justify-center px-3 py-2 rounded-sm bg-accent text-on-accent font-label text-sm md:text-label-lg whitespace-nowrap shrink-0 hover:bg-secondary-container transition-colors duration-state-change"
        >
          {WIDGET_COPY.floatingCta}
        </Link>
      </div>
    </>
  );
}
