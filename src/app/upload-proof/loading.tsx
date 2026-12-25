export default function UploadProofLoading() {
  return (
    <div className="min-h-screen bg-surface flex flex-col animate-pulse">
      <div className="h-20 bg-surface-container-lowest border-b border-outline-variant" />
      <main className="flex-1 w-full max-w-6xl mx-auto px-gutter-md md:px-gutter-xl py-section-sm md:py-section-lg flex items-center justify-center">
        <div className="w-full max-w-xl h-[520px] rounded-md bg-surface-container-lowest border border-outline-variant" />
      </main>
    </div>
  );
}
