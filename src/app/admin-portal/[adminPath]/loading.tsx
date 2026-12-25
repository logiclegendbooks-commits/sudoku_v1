export default function AdminPortalLoading() {
  return (
    <div className="min-h-screen flex bg-surface animate-pulse">
      <aside className="w-64 shrink-0 bg-primary/90" />
      <main className="flex-1 p-gutter-xl">
        <div className="max-w-7xl mx-auto flex flex-col gap-gutter-lg">
          <div className="h-10 w-64 rounded-md bg-surface-container" />
          <div className="grid grid-cols-4 gap-gutter-md">
            <div className="h-28 rounded-md bg-surface-container-lowest border border-outline-variant" />
            <div className="h-28 rounded-md bg-surface-container-lowest border border-outline-variant" />
            <div className="h-28 rounded-md bg-surface-container-lowest border border-outline-variant" />
            <div className="h-28 rounded-md bg-surface-container-lowest border border-outline-variant" />
          </div>
          <div className="h-80 rounded-md bg-surface-container-lowest border border-outline-variant" />
        </div>
      </main>
    </div>
  );
}
