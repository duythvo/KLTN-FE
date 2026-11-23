import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, PenLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { evaluationApi } from "@/features/evaluation/api";

/**
 * Nhắc người được Trưởng khoa chọn làm thư ký cuộc họp (quyền theo hồ sơ, không có vai trò riêng) vào điền và ký biên bản.
 * Không có việc chờ thì không hiện gì.
 */
export function PendingMinutesBanner({ periodId }: { periodId?: string | null }) {
  const navigate = useNavigate();
  const [items, setItems] = useState<{ periodId: string; list: { dossierId: string; departmentName: string }[] } | null>(null);
  useEffect(() => {
    if (!periodId) return;
    let alive = true;
    evaluationApi.getMyJourney(periodId)
      .then((j) => alive && setItems({ periodId, list: j?.pendingMinutes ?? [] }))
      .catch(() => alive && setItems({ periodId, list: [] }));
    return () => { alive = false; };
  }, [periodId]);
  const list = items && items.periodId === periodId ? items.list : [];
  if (list.length === 0) return null;
  return (
    <div className="space-y-2">
      {list.map((p) => (
        <div key={p.dossierId} role="status" className="flex flex-col gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 sm:flex-row sm:items-center">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#21409A]"><PenLine className="h-4 w-4" /></span>
          <p className="min-w-0 flex-1 text-sm text-slate-800">
            Bạn là <strong>thư ký cuộc họp bình xét</strong> của {p.departmentName || "đơn vị"}. Điều hành bỏ phiếu (mở vòng, chiếu QR), điền thông tin cuộc họp và ký biên bản (Mẫu 2).
          </p>
          <Button size="sm" className="shrink-0 gap-1.5 bg-[#21409A] text-white hover:bg-[#1a347d]" onClick={() => navigate(`/evaluation/minutes-sign/${p.dossierId}`)}>
            Điều hành họp & ký biên bản<ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      ))}
    </div>
  );
}
