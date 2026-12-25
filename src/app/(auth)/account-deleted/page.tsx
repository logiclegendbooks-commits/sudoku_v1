import Link from "next/link";

export default function AccountDeletedPage() {
  return (
    <section className="bg-surface-container-lowest border border-outline-variant rounded-md max-w-lg w-full p-gutter-lg md:p-gutter-xl flex flex-col items-center text-center gap-gutter-lg">
      <span className="w-14 h-14 rounded-full bg-surface-container-low border border-outline-variant text-primary flex items-center justify-center">
        <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
          check_circle
        </span>
      </span>
      <div className="flex flex-col gap-gutter-xs">
        <h1 className="font-headline text-headline-md text-primary">
          Your account has been deleted
        </h1>
        <p className="font-body text-body-md text-on-surface-variant">
          Your account, puzzle progress, and uploaded files have been permanently removed.
        </p>
      </div>
      <Link
        href="/"
        className="inline-flex items-center justify-center min-h-tap-target px-gutter-xl rounded-sm bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors"
      >
        Back to home
      </Link>
    </section>
  );
}
