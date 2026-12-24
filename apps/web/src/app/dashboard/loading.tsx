export default function DashboardLoading() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="h-3 w-28 rounded bg-[#E4E7EC]" />
          <div className="h-8 w-52 rounded-lg bg-[#E4E7EC]" />
          <div className="h-4 w-80 max-w-full rounded bg-[#EAECF0]" />
        </div>
        <div className="h-10 w-36 rounded-lg bg-[#E4E7EC]" />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div
            key={idx}
            className="rounded-xl border border-[#E4E7EC] bg-white p-4"
          >
            <div className="h-3 w-20 rounded bg-[#EAECF0]" />
            <div className="mt-3 h-7 w-12 rounded bg-[#E4E7EC]" />
          </div>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {Array.from({ length: 3 }).map((_, idx) => (
          <div
            key={idx}
            className="h-32 rounded-xl border border-[#E4E7EC] bg-white p-5"
          />
        ))}
      </div>

      <div className="h-48 rounded-xl border border-[#E4E7EC] bg-white p-6" />
    </div>
  );
}
