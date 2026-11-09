import { useNavigate } from "react-router-dom";
import { CheckCircle2 } from "lucide-react";
import { CouncilList } from "@/features/councils/components/CouncilList";

export default function CouncilEvaluationsPage() {
  const navigate = useNavigate();

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-16">
      {/* ── Page Header ── */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Kết quả Đánh giá Thẩm định
          </h1>
        </div>
      </div>

      {/* ── Council List for Evaluation Results ── */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            Hội đồng đã hoàn thành thẩm định
          </div>
        </div>

        <CouncilList
          isMyCouncils={true}
          statusFilter="COMPLETED"
          onCouncilClick={(id) => navigate(`/councils/${id}`)}
        />
      </div>
    </div>
  );
}
