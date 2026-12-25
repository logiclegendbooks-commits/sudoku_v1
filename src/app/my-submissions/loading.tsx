export default function MySubmissionsLoading() {
  return (
    <div className="min-h-screen bg-surface flex flex-col animate-pulse">
      <div className="h-20 bg-surface-container-lowest border-b border-outline-variant" />
      <main className="flex-1 w-full max-w-6xl mx-auto px-gutter-md md:px-gutter-xl py-section-sm md:py-section-lg flex flex-col gap-gutter-lg">
        <div className="h-10 w-60 rounded-md bg-surface-container" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
          <div className="h-24 rounded-md bg-surface-container-lowest border border-outline-variant" />
          <div className="h-24 rounded-md bg-surface-container-lowest border border-outline-variant" />
          <div className="h-24 rounded-md bg-surface-container-lowest border border-outline-variant" />
        </div>
        <div className="h-96 rounded-md bg-surface-container-lowest border border-outline-variant" />
      </main>
    </div>
  );
}
