import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { COPIED_RATIO, LEVEL_HINT, LEVEL_LABEL, type DuplicateLevel } from "./api";

const STYLE: Record<DuplicateLevel, string> = {
  NONE: "border-slate-200 bg-slate-50 text-slate-600",
  SAME_TOPIC: "border-sky-200 bg-sky-50 text-sky-700",
  SUSPECTED: "border-amber-200 bg-amber-50 text-amber-800",
  DUPLICATE: "border-rose-200 bg-rose-50 text-rose-700",
};

/** Nhãn mức trùng; `hideLow`: ẩn Không trùng / Cùng chủ đề (dùng trong danh sách cho gọn). */
export function DuplicateBadge({ level, hideLow, className }: { level?: DuplicateLevel | null; hideLow?: boolean; className?: string }) {
  if (!level || (hideLow && (level === "NONE" || level === "SAME_TOPIC"))) return null;
  return (
    <Badge variant="outline" className={cn("whitespace-nowrap text-xs", STYLE[level], className)} title={`${LEVEL_HINT[level]} (AI, chỉ mang tính tham khảo)`}>
      AI: {LEVEL_LABEL[level]}
    </Badge>
  );
}

/** Tỉ lệ chép nguyên văn = số từ trong các đoạn giống hệt ≥ 8 từ ÷ số từ bài ngắn hơn (tỉ lệ thật, không phải cosine). */
export function CopiedNote({ ratio }: { ratio: number }) {
  if (ratio <= 0) return null;
  const pct = Math.max(1, Math.round(ratio * 100));
  return (
    <p className="text-xs text-rose-700">
      {ratio >= COPIED_RATIO
        ? <><b>Trùng cao do chép nguyên văn:</b> {pct}% nội dung bài ngắn hơn nằm trong các đoạn giống hệt (từ 8 từ liên tiếp).</>
        : <>Có đoạn giống nguyên văn ({pct}% nội dung bài ngắn hơn).</>}
    </p>
  );
}

/** Chú giải 3 mức + lưu ý giới hạn của AI. */
export function LevelLegend() {
  const levels: DuplicateLevel[] = ["SAME_TOPIC", "SUSPECTED", "DUPLICATE"];
  return (
    <div className="space-y-1 text-xs text-slate-500">
      <p>{levels.map((l) => <span key={l} className="mr-3 inline-block"><b className="font-medium text-slate-600">{LEVEL_LABEL[l]}:</b> {LEVEL_HINT[l].toLowerCase()}.</span>)}</p>
      <p>AI chỉ phát hiện được một phần các trường hợp trùng — không thấy trùng không có nghĩa là sáng kiến mới.</p>
    </div>
  );
}

/** Thông tin về bài kia: của người xem / cùng tác giả / đã bị từ chối — để người xem hiểu đúng kết quả trùng. */
export function CandidateMeta({ c }: { c: { recognized: boolean; mine?: boolean; sameAuthor?: boolean; otherStatus?: string | null } }) {
  const tags = [
    c.mine ? "Sáng kiến của bạn" : c.sameAuthor ? "Cùng tác giả" : null,
    c.otherStatus === "KHOA_REJECTED" ? "Khoa từ chối" : c.otherStatus === "TRUONG_REJECTED" ? "Trường từ chối" : null,
  ].filter(Boolean);
  if (!tags.length) return null;
  return (
    <span className="flex flex-wrap gap-1">
      {tags.map((t) => <span key={t} className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-xs text-slate-600">{t}</span>)}
    </span>
  );
}

/** "Đã công nhận" có màu riêng — cùng màu trạng thái FINAL_APPROVED ở các danh sách khác (status.ts). */
export function RecognizedChip() {
  return <span className="ml-1.5 inline-flex rounded-full bg-emerald-100 px-1.5 align-middle text-[11px] font-medium text-emerald-800">Đã công nhận</span>;
}
