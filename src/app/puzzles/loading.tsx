export default function PuzzlesLoading() {
  return (
    <div className="min-h-screen bg-surface flex flex-col animate-pulse">
      <div className="h-20 bg-surface-container-lowest border-b border-outline-variant" />
      <main className="flex-1 w-full max-w-6xl mx-auto px-gutter-md md:px-gutter-xl py-section-sm md:py-section-lg flex flex-col gap-gutter-lg">
        <div className="h-10 w-56 rounded-md bg-surface-container" />
        <div className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md md:p-gutter-xl grid grid-cols-4 sm:grid-cols-5 md:grid-cols-10 gap-gutter-sm">
          {Array.from({ length: 30 }).map((_, i) => (
            <div key={i} className="h-16 rounded-sm bg-surface-container" />
          ))}
        </div>
      </main>
    </div>
  );
}
