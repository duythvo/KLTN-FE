import { Card,CardContent } from "@/components/ui/card";
import { useDashboardStatisticsData } from "@/features/dashboard/hooks/useDashboardStatisticsData";

// ─── Stat Card ────────────────────────────────────────────────────────────────

interface StatCardProps {
  label: string;
  value: number | string;
  colorClass: string;
  icon: React.ReactNode;
}

function StatCard({ label, value, colorClass, icon }: StatCardProps) {
  return (
    <Card className="border-slate-200 shadow-sm transition-shadow hover:shadow-md">
      <CardContent className="flex items-center gap-4 p-5">
        <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${colorClass}`}>
          {icon}
        </div>
        <div>
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <p className="mt-0.5 text-2xl font-bold text-slate-900">{value}</p>
        </div>
      </CardContent>
    </Card>
  );
}

function StatCardSkeleton() {
  return (
    <Card className="border-slate-200 shadow-sm">
      <CardContent className="flex items-center gap-4 p-5">
        <div className="h-12 w-12 animate-pulse rounded-xl bg-slate-100" />
        <div className="flex flex-col gap-2">
          <div className="h-3 w-24 animate-pulse rounded bg-slate-100" />
          <div className="h-6 w-16 animate-pulse rounded bg-slate-100" />
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export function DashboardStatsList() {
  const { statistics, isLoading, isError, error } = useDashboardStatisticsData();

  if (isLoading) {
    return (
      <section aria-label="Đang tải thống kê" className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => <StatCardSkeleton key={i} />)}
      </section>
    );
  }

  if (isError) {
    return (
      <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-600">
        Không thể tải dữ liệu thống kê:{" "}
        {error instanceof Error ? error.message : "Lỗi không xác định"}
      </div>
    );
  }

  const cards: StatCardProps[] = [
    {
      label: "Tổng sáng kiến",
      value: statistics?.totalInnovations ?? 0,
      colorClass: "bg-blue-50 text-[#21409A]",
      icon: (
        <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      ),
    },
    {
      label: "Đã phê duyệt",
      value: statistics?.approved ?? 0,
      colorClass: "bg-emerald-50 text-emerald-600",
      icon: (
        <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
    },
    {
      label: "Đang chờ",
      value: statistics?.pending ?? 0,
      colorClass: "bg-amber-50 text-amber-600",
      icon: (
        <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
    },
    {
      label: "Đã từ chối",
      value: statistics?.rejected ?? 0,
      colorClass: "bg-red-50 text-red-500",
      icon: (
        <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
    },
  ];

  return (
    <section aria-label="Thống kê sáng kiến" className="grid grid-cols-2 gap-4 md:grid-cols-4">
      {cards.map((card) => <StatCard key={card.label} {...card} />)}
    </section>
  );
}
