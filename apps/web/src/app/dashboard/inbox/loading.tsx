export default function InboxLoading() {
  return (
    <div className="grid h-[calc(100vh-3.5rem)] animate-pulse grid-cols-1 bg-white lg:h-screen lg:grid-cols-[300px_1fr_280px]">
      <div className="border-r border-[#E4E7EC] p-4 space-y-3">
        <div className="h-9 rounded-lg bg-[#EAECF0]" />
        <div className="h-8 rounded-lg bg-[#F2F4F7]" />
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex items-center gap-3 py-2">
            <div className="h-9 w-9 shrink-0 rounded-full bg-[#E4E7EC]" />
            <div className="flex-1 space-y-1.5">
              <div className="h-3 w-28 rounded bg-[#E4E7EC]" />
              <div className="h-2.5 w-40 rounded bg-[#F2F4F7]" />
            </div>
          </div>
        ))}
      </div>
      <div className="hidden flex-col justify-between bg-[#F8F9FB] p-6 lg:flex">
        <div className="h-10 w-56 rounded-lg bg-[#E4E7EC]" />
        <div className="space-y-3">
          <div className="h-14 w-2/3 rounded-2xl bg-white" />
          <div className="ml-auto h-14 w-1/2 rounded-2xl bg-[#DBEAFE]" />
        </div>
        <div className="h-20 rounded-xl bg-white" />
      </div>
      <div className="hidden border-l border-[#E4E7EC] p-4 space-y-4 lg:block">
        <div className="h-5 w-24 rounded bg-[#E4E7EC]" />
        <div className="h-24 rounded-xl bg-[#F8F9FB]" />
        <div className="h-32 rounded-xl bg-[#F8F9FB]" />
      </div>
    </div>
  );
}
