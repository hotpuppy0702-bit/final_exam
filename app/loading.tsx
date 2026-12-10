export default function Loading() {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <header className="bg-white border-b border-slate-200 h-16 flex items-center px-6">
        <div className="h-5 w-72 bg-slate-200 rounded animate-pulse" />
      </header>
      <div className="flex-1 flex">
        <aside className="hidden lg:block w-72 bg-white border-r border-slate-200 p-4 space-y-3">
          <div className="h-8 bg-slate-200 rounded animate-pulse" />
          <div className="h-6 w-3/4 bg-slate-100 rounded animate-pulse" />
          <div className="h-6 w-2/3 bg-slate-100 rounded animate-pulse" />
          <div className="h-6 w-4/5 bg-slate-100 rounded animate-pulse" />
        </aside>
        <main className="flex-1 p-6 space-y-6">
          <div className="h-5 w-40 bg-slate-200 rounded animate-pulse" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="bg-white rounded-xl border border-slate-200 p-5 space-y-3"
              >
                <div className="h-4 w-24 bg-slate-200 rounded animate-pulse" />
                <div className="h-8 w-20 bg-slate-200 rounded animate-pulse" />
                <div className="h-3 w-36 bg-slate-100 rounded animate-pulse" />
              </div>
            ))}
          </div>
        </main>
      </div>
    </div>
  );
}
