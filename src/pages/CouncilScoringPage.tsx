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
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Chấm điểm & Nhận xét Sáng kiến
            </h1>
            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 border border-amber-200">
              Thành viên Hội đồng
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Danh sách các Hội đồng thẩm định bạn được phân công tham gia đánh giá và cho điểm sáng kiến
          </p>
        </div>
      </div>

      {/* ── Council List for Scoring ── */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
            <Clock className="h-4 w-4 text-[#21409A]" />
            Hội đồng đang hoạt động cần thực hiện chấm điểm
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
