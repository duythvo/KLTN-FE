import type { MonthlyRatingGrade, MonthlyRatingItemDto } from "@/services/evaluation.types";
import { cn } from "@/lib/utils";

const GRADE_STYLE: Record<MonthlyRatingGrade, { label: string; cls: string }> = {
  A: { label: "A", cls: "bg-emerald-100 text-emerald-800 ring-emerald-300" },
  B: { label: "B", cls: "bg-amber-100 text-amber-800 ring-amber-300" },
  C: { label: "C", cls: "bg-red-100 text-red-800 ring-red-300" },
  D: { label: "D", cls: "bg-red-200 text-red-900 ring-red-400" },
  NGHI_THAI_SAN: { label: "TS", cls: "bg-slate-100 text-slate-700 ring-slate-300" },
  NGHI_OM: { label: "Ốm", cls: "bg-orange-50 text-orange-800 ring-orange-200" },
  KHONG_XEP_LOAI: { label: "KXL", cls: "bg-orange-50 text-orange-800 ring-orange-200" },
};


/**
 * Lưới 12 tháng năm học (Tháng 8 → Tháng 7 năm sau) với badge loại của từng tháng (TC-06).
 * Ô trống: chưa ban hành điểm. Ô gạch: trước ngày tuyển dụng.
 */
export function MonthlyRatingGrid({ months }: { months?: MonthlyRatingItemDto[] | null }) {
  if (!months?.length) return null;
  return (
    <div className="space-y-2">
      <ol className="grid grid-cols-4 gap-1.5 sm:grid-cols-6 lg:grid-cols-12" aria-label="Kết quả xếp loại 12 tháng của năm học">
        {months.map((m) => {
          const style = m.grade ? GRADE_STYLE[m.grade] : null;
          const employed = m.employed !== false;
          const title = !employed ? "Trước ngày tuyển dụng"
            : m.provisional ? `Tháng ${m.month}/${m.year}: tạm tính loại A (chưa ban hành điểm, không có kỷ luật trong tháng)`
            : m.grade ? `Tháng ${m.month}/${m.year}: ${m.grade === "NGHI_THAI_SAN" ? "Nghỉ thai sản" : m.grade === "NGHI_OM" ? "Nghỉ ốm" : m.grade === "KHONG_XEP_LOAI" ? "Không xếp loại" : "Loại " + m.grade}`
            : `Tháng ${m.month}/${m.year}: chưa ban hành`;
          return (
            <li key={`${m.year}-${m.month}`} title={title}
              className={cn("flex flex-col items-center rounded-lg border px-1 py-1.5 text-center",
                employed ? "border-slate-200 bg-white" : "border-dashed border-slate-200 bg-slate-50 opacity-60")}>
              <span className="text-[11px] text-slate-500">T{m.month}/{String(m.year).slice(2)}</span>
              {style ? (
                <span className={cn("mt-1 min-w-8 rounded-md px-1.5 py-0.5 text-xs font-bold ring-1", style.cls, m.provisional && "border border-dashed opacity-80")}>
                  {style.label}{m.provisional && <sup className="ml-0.5 font-normal">tạm</sup>}
                </span>
              ) : (
                <span className="mt-1 min-w-8 rounded-md border border-dashed border-slate-300 px-1.5 py-0.5 text-xs text-slate-400">
                  {employed ? "—" : "×"}
                </span>
              )}
            </li>
          );
        })}
      </ol>
      <p className="text-[11px] leading-relaxed text-slate-500">
        TS: nghỉ thai sản (được tính để bình xét LĐTT, CV 882 tr.5) · Ốm: nghỉ ốm · KXL: không xếp loại · A<sup>tạm</sup>: tháng 7 tạm tính A khi chưa ban hành · —: chưa ban hành điểm (T8 → T6 phải có điểm mới đăng ký được danh hiệu) · ×: trước ngày tuyển dụng
      </p>
    </div>
  );
}
