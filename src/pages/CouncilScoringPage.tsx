import { useNavigate } from "react-router-dom";
import { Clock } from "lucide-react";
import { CouncilList } from "@/features/councils/components/CouncilList";

export default function CouncilScoringPage() {
  const navigate = useNavigate();

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-16">
      {/* ── Page Header ── */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Hội đồng của tôi
          </h1>
        </div>
      </div>

      {/* ── Council List for Scoring ── */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
            <Clock className="h-4 w-4 text-[#21409A]" />
            Hội đồng đang hoạt động
          </div>
        </div>

        <CouncilList
          isMyCouncils={true}
          activeFilter={true}
          onCouncilClick={(id) => navigate(`/councils/${id}`)}
        />
      </div>
    </div>
  );
}
