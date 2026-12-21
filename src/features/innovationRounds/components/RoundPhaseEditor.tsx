import { Plus, Trash2 } from "lucide-react";
import { addDays, format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { PhaseType, ReviewCouncilLevel } from "@/services/innovationRound.types";

/** Trạng thái một giai đoạn trong lúc sửa. */
export interface PhaseItemState {
  id: string;
  name: string;
  phaseType: PhaseType;
  reviewCouncilLevel: ReviewCouncilLevel;
  startDate: string;
  endDate: string;
  description: string;
  isDeadline: boolean;
  allowLateSubmission: boolean;
  /** yyyy-MM-dd: nộp trễ được đến hết ngày này */
  lateSubmissionUntil: string;
}

const nextDay = (d: string) => {
  const x = new Date(d + "T00:00:00Z");
  x.setUTCDate(x.getUTCDate() + 1);
  return x.toISOString().slice(0, 10);
};
const prevDay = (d: string) => {
  const x = new Date(d + "T00:00:00Z");
  x.setUTCDate(x.getUTCDate() - 1);
  return x.toISOString().slice(0, 10);
};
/** Ngày "Nộp trễ đến" muộn nhất: trước Chấm cấp Trường / Công bố và không sau hết đợt. */
function lateMax(phases: PhaseItemState[], roundEnd?: string) {
  const school = phases
    .filter(
      (p) =>
        (p.phaseType === "ANNOUNCEMENT" || (p.phaseType === "SCORING" && p.reviewCouncilLevel === "TRUONG")) &&
        p.startDate,
    )
    .map((p) => prevDay(p.startDate))
    .sort()[0];
  return [school, roundEnd].filter(Boolean).sort()[0] as string | undefined;
}

const phaseLabels: Record<PhaseType, string> = {
  SUBMISSION: "Nộp hồ sơ",
  SCORING: "Chấm điểm",
  ANNOUNCEMENT: "Công bố",
};

/** Tên mặc định theo loại + cấp hội đồng (giai đoạn chấm điểm tách rõ Khoa / Trường). */
export function defaultPhaseName(type: PhaseType, level?: ReviewCouncilLevel): string {
  if (type === "SUBMISSION") return "Tiếp nhận hồ sơ sáng kiến";
  if (type === "ANNOUNCEMENT") return "Công bố kết quả";
  return level === "TRUONG" ? "Chấm điểm sáng kiến cấp Trường" : "Chấm điểm sáng kiến cấp Khoa";
}

const AUTO_NAMES = new Set([
  "Chấm điểm sáng kiến", // tên mặc định cũ
  ...(["SUBMISSION", "SCORING", "ANNOUNCEMENT"] as const).flatMap((t) =>
    (["KHOA", "TRUONG"] as const).map((l) => defaultPhaseName(t, l)),
  ),
]);

/** Tên rỗng hoặc vẫn là tên tự sinh → được phép tự đổi theo loại/cấp; tên người dùng tự gõ thì giữ nguyên. */
export const isAutoPhaseName = (name: string) => !name.trim() || AUTO_NAMES.has(name.trim());

interface Props {
  phases: PhaseItemState[];
  selectedIndex: number;
  startDate: string;
  endDate: string;
  errors: string[];
  onSelect: (index: number) => void;
  onChange: (phases: PhaseItemState[]) => void;
  onAdd: () => void;
}

/** Sửa danh sách giai đoạn của đợt (loại, ngày, cấp hội đồng, nộp trễ). */
export function RoundPhaseEditor({
  phases,
  selectedIndex,
  startDate,
  endDate,
  errors,
  onSelect,
  onChange,
  onAdd,
}: Props) {
  const phase = phases[selectedIndex];
  const previousEnd = phases[selectedIndex - 1]?.endDate;
  const nextStart = phases[selectedIndex + 1]?.startDate;
  const minStart =
    [startDate, previousEnd ? format(addDays(new Date(previousEnd), 1), "yyyy-MM-dd") : ""].sort().at(-1) || undefined;
  const maxEnd = [endDate, nextStart ? format(addDays(new Date(nextStart), -1), "yyyy-MM-dd") : ""]
    .filter(Boolean)
    .sort()[0];
  const update = (values: Partial<PhaseItemState>) =>
    onChange(
      phases.map((p, i) => {
        if (i !== selectedIndex) return p;
        const next = { ...p, ...values };
        // Đổi loại / cấp hội đồng mà tên còn là tên tự sinh → đổi tên theo, tránh "Công bố kết quả" mang loại Chấm điểm
        const typeOrLevelChanged = values.phaseType !== undefined || values.reviewCouncilLevel !== undefined;
        if (typeOrLevelChanged && values.name === undefined && isAutoPhaseName(p.name)) {
          next.name = defaultPhaseName(next.phaseType, next.reviewCouncilLevel);
        }
        return next;
      }),
    );
  return (
    <div className="space-y-5">
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(240px,1fr)_minmax(0,2fr)]">
        <section
          aria-labelledby="phase-list-heading"
          className="min-w-0 rounded-lg border border-slate-200 bg-white p-4 sm:p-5"
        >
          <div className="mb-4 flex items-center justify-between gap-3">
            <h3 id="phase-list-heading" className="text-lg font-semibold text-[#21409A]">
              Danh sách giai đoạn
            </h3>
            <span className="shrink-0 text-sm text-slate-600">{phases.length} giai đoạn</span>
          </div>
          <ol className="space-y-3">
            {phases.map((p, index) => (
              <li
                key={p.id}
                className={`rounded-md border ${selectedIndex === index ? "border-[#21409A] bg-blue-50" : "border-slate-200"}`}
              >
                <div className="flex items-start gap-1 p-1">
                  <button
                    type="button"
                    aria-current={selectedIndex === index ? "step" : undefined}
                    onClick={() => onSelect(index)}
                    className="min-w-0 flex-1 rounded p-3 text-left focus-visible:outline-2 focus-visible:outline-[#21409A]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">Giai đoạn {index + 1}</span>
                      <span className="text-sm text-[#21409A]">{phaseLabels[p.phaseType]}</span>
                    </div>
                    <p className="mt-1 break-words text-base text-slate-700">{p.name || "Chưa đặt tên"}</p>
                    <p className="mt-2 text-[13px] text-slate-600">
                      {p.startDate ? format(new Date(p.startDate), "dd/MM/yyyy") : "Chưa chọn ngày"} đến{" "}
                      {p.endDate ? format(new Date(p.endDate), "dd/MM/yyyy") : "chưa chọn ngày"}
                    </p>
                    {p.description && (
                      <p className="mt-2 line-clamp-2 break-words text-sm text-slate-600">{p.description}</p>
                    )}
                    {p.allowLateSubmission && (
                      <p className="mt-2 text-sm text-slate-700">
                        Nộp trễ đến{" "}
                        {p.lateSubmissionUntil ? format(new Date(p.lateSubmissionUntil), "dd/MM/yyyy") : "…"}
                      </p>
                    )}
                  </button>
                  {phases.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="shrink-0 text-slate-600 hover:text-red-700"
                      aria-label={`Xóa giai đoạn ${index + 1}`}
                      onClick={() => {
                        onChange(phases.filter((_, i) => i !== index));
                        onSelect(
                          Math.max(
                            0,
                            selectedIndex > index ? selectedIndex - 1 : Math.min(selectedIndex, phases.length - 2),
                          ),
                        );
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ol>
          <Button type="button" variant="soft" onClick={onAdd} className="mt-4 w-full gap-2 text-[#21409A]">
            <Plus className="h-4 w-4" />
            Thêm giai đoạn
          </Button>
        </section>

        {phase && (
          <section
            aria-labelledby="phase-detail-heading"
            className="min-w-0 space-y-6 rounded-lg border border-slate-200 bg-white p-5 sm:p-6"
          >
            <h3 id="phase-detail-heading" className="text-xl font-semibold text-primary">
              Giai đoạn #{selectedIndex + 1}
            </h3>
            <div className="grid gap-5 sm:grid-cols-3">
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="phase-name" className="text-sm">
                  Tên giai đoạn <span className="text-red-600">*</span>
                </Label>
                <Input id="phase-name" required value={phase.name} onChange={(e) => update({ name: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phase-type" className="text-sm">
                  Loại giai đoạn <span className="text-red-600">*</span>
                </Label>
                <Select
                  value={phase.phaseType}
                  onValueChange={(value: PhaseType) =>
                    update({
                      phaseType: value,
                      ...(value !== "SUBMISSION" ? { isDeadline: false, allowLateSubmission: false } : {}),
                    })
                  }
                >
                  <SelectTrigger id="phase-type" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(phaseLabels).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="phase-description" className="text-sm">
                Mô tả chi tiết
              </Label>
              <Textarea
                id="phase-description"
                rows={3}
                value={phase.description}
                onChange={(e) => update({ description: e.target.value })}
              />
            </div>
            {phase.phaseType === "SCORING" && (
              <div className="space-y-2">
                <Label htmlFor="phase-council" className="text-sm">
                  Cấp hội đồng <span className="text-red-600">*</span>
                </Label>
                <Select
                  value={phase.reviewCouncilLevel}
                  onValueChange={(value: ReviewCouncilLevel) => update({ reviewCouncilLevel: value })}
                >
                  <SelectTrigger id="phase-council">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="KHOA">Cấp Khoa/Đơn vị</SelectItem>
                    <SelectItem value="TRUONG">Cấp Trường</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="phase-start" className="text-sm">
                  Thời gian bắt đầu <span className="text-red-600">*</span>
                </Label>
                <Input
                  id="phase-start"
                  type="date"
                  required
                  min={minStart}
                  max={phase.endDate || maxEnd || undefined}
                  value={phase.startDate}
                  onChange={(e) => update({ startDate: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phase-end" className="text-sm">
                  Thời gian kết thúc <span className="text-red-600">*</span>
                </Label>
                <Input
                  id="phase-end"
                  type="date"
                  required
                  min={phase.startDate || minStart}
                  max={maxEnd || undefined}
                  value={phase.endDate}
                  onChange={(e) => update({ endDate: e.target.value })}
                />
              </div>
            </div>
            {phase.phaseType === "SUBMISSION" && (
              <fieldset className="space-y-4 border-t border-slate-200 pt-5">
                <legend className="sr-only">Quy định hạn nộp hồ sơ</legend>
                <label className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed text-slate-700">
                  <input
                    type="checkbox"
                    className="mt-1 h-4 w-4 shrink-0 accent-[#21409A]"
                    checked={phase.allowLateSubmission}
                    onChange={(e) =>
                      update({
                        allowLateSubmission: e.target.checked,
                        lateSubmissionUntil: e.target.checked ? phase.lateSubmissionUntil : "",
                      })
                    }
                  />
                  Cho phép nộp hồ sơ khi quá hạn giai đoạn
                </label>
                {phase.allowLateSubmission && (
                  <div className="space-y-2 pl-7">
                    <Label htmlFor="phase-late-until" className="text-sm">
                      Nộp trễ đến ngày <span className="text-red-600">*</span>
                    </Label>
                    <Input
                      id="phase-late-until"
                      type="date"
                      className="sm:w-56"
                      required
                      min={phase.endDate ? nextDay(phase.endDate) : undefined}
                      max={lateMax(phases, endDate) || undefined}
                      value={phase.lateSubmissionUntil ?? ""}
                      onChange={(e) => update({ lateSubmissionUntil: e.target.value })}
                    />
                  </div>
                )}
                <p className="text-[13px] leading-relaxed text-slate-600">
                  Hạn nộp tính đến hết ngày kết thúc (hoặc ngày "Nộp trễ đến" nếu bật nộp trễ). Khoa được tự gia hạn Nộp
                  và Chấm của khoa, miễn nằm trong khung của đợt (đến hết Chấm cấp Khoa). Bài nộp trễ tự vào hội đồng
                  khoa đang chấm và gắn nhãn Nộp trễ.
                </p>
              </fieldset>
            )}
          </section>
        )}
      </div>
      {errors.length > 0 && (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <p className="font-semibold">Cần hoàn thiện cấu hình giai đoạn:</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {errors.map((error, index) => (
              <li key={index}>{error}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
