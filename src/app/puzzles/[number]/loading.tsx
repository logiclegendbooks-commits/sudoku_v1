export default function PuzzleDetailLoading() {
  return (
    <div className="min-h-screen bg-surface flex flex-col animate-pulse">
      <div className="h-20 bg-surface-container-lowest border-b border-outline-variant" />
      <main className="flex-1 w-full max-w-6xl mx-auto px-gutter-md md:px-gutter-xl py-section-sm flex flex-col gap-gutter-lg">
        <div className="h-10 w-72 rounded-md bg-surface-container" />
        <div className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md sm:p-gutter-xl grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
          <div className="lg:col-span-7 aspect-square max-w-[486px] w-full mx-auto rounded-sm bg-surface-container" />
          <div className="lg:col-span-5 flex flex-col gap-gutter-md">
            <div className="h-40 w-full rounded-md bg-surface-container" />
            <div className="h-12 w-full rounded-md bg-surface-container" />
            <div className="h-12 w-full rounded-md bg-surface-container" />
          </div>
        </div>
      </main>
    </div>
  );
}
