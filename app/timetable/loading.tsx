export default function TimetableLoading() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F4F7FB]">
      <header className="bg-white border-b border-[#E4EBF5] h-16 flex items-center px-6">
        <div className="h-5 w-64 bg-slate-200 rounded animate-pulse" />
      </header>
      <div className="flex-1 flex">
        <aside className="hidden lg:block w-72 bg-white border-r border-[#E4EBF5] p-4 space-y-3">
          <div className="h-8 bg-slate-200 rounded-xl animate-pulse" />
          <div className="h-6 w-3/4 bg-slate-100 rounded animate-pulse" />
          <div className="h-6 w-2/3 bg-slate-100 rounded animate-pulse" />
        </aside>
        <main className="flex-1 p-6 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white rounded-2xl border border-[#E4EBF5] p-5 h-24 animate-pulse" />
            ))}
          </div>
          <div className="bg-white rounded-2xl border border-[#E4EBF5] p-6 h-80 animate-pulse" />
        </main>
      </div>
    </div>
  );
}
