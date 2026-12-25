import Link from "next/link";
import { SITE_CONFIG } from "@/config/site";

interface BrandLogoProps {
  href?: string;
  size?: "md" | "sm";
  tone?: "light" | "dark";
}

export function BrandLogo({
  href = "/",
  size = "md",
  tone = "light",
}: BrandLogoProps) {
  const isDark = tone === "dark";
  const iconBoxClasses =
    size === "sm"
      ? `w-8 h-8 rounded-sm ${isDark ? "bg-accent text-on-accent" : "bg-primary text-accent"} flex items-center justify-center shrink-0`
      : `w-10 h-10 rounded-sm ${isDark ? "bg-accent text-on-accent" : "bg-primary text-accent"} flex items-center justify-center shrink-0`;
  const iconTextClasses =
    size === "sm"
      ? "material-symbols-outlined text-title-md"
      : "material-symbols-outlined text-title-lg";
  const titleClasses =
    size === "sm"
      ? `font-headline text-title-md ${isDark ? "text-on-primary" : "text-primary"}`
      : `font-headline text-title-lg ${isDark ? "text-on-primary" : "text-primary"}`;
  const subClasses = isDark
    ? "font-body font-normal text-on-primary/80"
    : "font-body font-normal text-on-surface-variant";

  const content = (
    <>
      <span className={iconBoxClasses}>
        <span className={iconTextClasses} aria-hidden="true">
          grid_on
        </span>
      </span>
      <span className={titleClasses}>
        {SITE_CONFIG.brandName}{" "}
        <span className={subClasses}>
          {SITE_CONFIG.brandSubName}
        </span>
      </span>
    </>
  );

  if (!href) {
    return <div className="flex items-center gap-gutter-sm">{content}</div>;
  }

  return (
    <Link
      href={href}
      className="flex items-center gap-gutter-sm min-h-tap-target rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      {content}
    </Link>
  );
}
