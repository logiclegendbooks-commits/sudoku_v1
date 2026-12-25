export default function DashboardLoading() {
  return (
    <div className="min-h-screen bg-surface flex flex-col animate-pulse">
      <div className="h-20 bg-surface-container-lowest border-b border-outline-variant" />
      <main className="flex-1 w-full max-w-6xl mx-auto px-gutter-md md:px-gutter-xl py-section-sm md:py-section-lg flex flex-col gap-gutter-lg">
        <div className="h-10 w-64 rounded-md bg-surface-container" />
        <div className="h-36 w-full rounded-md bg-surface-container-lowest border border-outline-variant" />
        <div className="h-64 w-full rounded-md bg-surface-container-lowest border border-outline-variant" />
        <div className="h-44 w-full rounded-md bg-surface-container" />
      </main>
    </div>
  );
}
