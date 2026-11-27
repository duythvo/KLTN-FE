import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { PeriodPhase } from "@/services/evaluation.types";
import { Label } from "@/components/ui/label";
import { MILESTONES, guidanceErrors, milestoneErrors, milestoneMin, type Milestones } from "./periodMilestones";

export function MilestoneFields({ value, onChange, original, sequential = true, idPrefix }: {
  value: Milestones;
  onChange: (next: Milestones) => void;
  /** Giá trị đã lưu (sửa đợt nháp): mốc không đổi thì không bắt "từ hôm nay". */
  original?: Milestones;
  /** Nhập xong mốc trước mới mở mốc sau. */
  sequential?: boolean;
  idPrefix: string;
}) {
  const errors = milestoneErrors(value, original);
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {MILESTONES.map(({ key, label, hint }, i) => {
        const prev = i > 0 ? MILESTONES[i - 1].key : null;
        const locked = sequential && !!prev && (!value[prev] || !!errors[prev]);
        const min = milestoneMin(value, key);
        const id = `${idPrefix}-${key}`;
        return (
          <div key={key} className="space-y-1">
            <Label htmlFor={id} className="text-xs font-semibold text-slate-700">
              {i + 1}. {label} <span className="text-red-600">*</span>
            </Label>
            <Input id={id} type="date" value={value[key]} min={min} disabled={locked}
              aria-invalid={!!errors[key]} aria-describedby={errors[key] ? `${id}-err` : undefined}
              onChange={(e) => onChange({ ...value, [key]: e.target.value })}
              className={`text-xs ${errors[key] ? "border-red-500 focus-visible:ring-red-500" : ""}`} />
            {errors[key] ? (
              <p id={`${id}-err`} role="alert" className="text-xs text-red-600">{errors[key]}</p>
            ) : locked ? (
              <p className="text-xs text-slate-400">Nhập đúng mốc trước để mở.</p>
            ) : hint ? (
              <p className="text-xs leading-snug text-slate-500">{hint}</p>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

/** Ngày (theo mốc) mà mỗi thẻ giai đoạn nhập: GĐ1 bắt đầu + kết thúc, GĐ2 / GĐ3 kết thúc (bắt đầu = ngày sau giai đoạn trước). */
const PHASE_DATES: Record<string, { key: keyof Milestones; label: string }[]> = {
  STAGE_1_INDIVIDUAL: [{ key: "startDate", label: "Ngày bắt đầu" }, { key: "personalDeadline", label: "Ngày kết thúc (hạn nộp hồ sơ)" }],
  STAGE_2_PARTY_REVIEW: [{ key: "reviewDeadline", label: "Ngày kết thúc (chốt danh sách bình xét)" }],
  STAGE_3_UNIT_MEETING: [{ key: "unitDeadline", label: "Ngày kết thúc (hạn nộp hồ sơ đơn vị)" }],
  STAGE_4_COUNCIL_APPRAISAL: [{ key: "endDate", label: "Ngày kết thúc (hạn công bố — đợt tự kết thúc)" }],
};
const PREV_END: Record<string, keyof Milestones | undefined> = {
  STAGE_2_PARTY_REVIEW: "personalDeadline", STAGE_3_UNIT_MEETING: "reviewDeadline", STAGE_4_COUNCIL_APPRAISAL: "unitDeadline",
};
const dayText = (day: string) => (day ? new Date(`${day}T00:00`).toLocaleDateString("vi-VN") : "");

/** Thẻ giai đoạn của đợt (giống tạo đợt sáng kiến): loại cố định theo thứ tự, sửa tên / mô tả / ngày. */
export function PhaseFields({ value, onChange, phases, onPhasesChange, original, sequential = true, idPrefix }: {
  value: Milestones;
  onChange: (next: Milestones) => void;
  phases: PeriodPhase[];
  onPhasesChange: (next: PeriodPhase[]) => void;
  original?: Milestones;
  sequential?: boolean;
  idPrefix: string;
}) {
  const errors = milestoneErrors(value, original);
  const order = MILESTONES.map((m) => m.key);
  const setPhase = (i: number, patch: Partial<PeriodPhase>) => onPhasesChange(phases.map((p, j) => (j === i ? { ...p, ...patch } : p)));
  return (
    <ol className="space-y-3">
      {phases.map((phase, i) => {
        const prevEnd = PREV_END[phase.key];
        return (
          <li key={phase.key} className="space-y-2 rounded-lg border border-slate-200 bg-white p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#21409A]">Giai đoạn {i + 1}</p>
            <div className="space-y-1">
              <Label htmlFor={`${idPrefix}-${phase.key}-name`} className="text-xs font-semibold text-slate-700">Tên giai đoạn <span className="text-red-600">*</span></Label>
              <Input id={`${idPrefix}-${phase.key}-name`} value={phase.name} maxLength={255} onChange={(e) => setPhase(i, { name: e.target.value })}
                aria-invalid={!phase.name.trim()} className={`text-xs ${phase.name.trim() ? "" : "border-red-500"}`} />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`${idPrefix}-${phase.key}-desc`} className="text-xs font-semibold text-slate-700">Mô tả</Label>
              <Textarea id={`${idPrefix}-${phase.key}-desc`} rows={2} maxLength={2000} value={phase.description}
                onChange={(e) => setPhase(i, { description: e.target.value })} className="text-xs" />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {prevEnd && (
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-slate-700">Ngày bắt đầu</p>
                  <p className="text-xs text-slate-500">{value[prevEnd] ? `Ngay sau ${dayText(value[prevEnd])}` : "Ngay sau giai đoạn trước"}</p>
                </div>
              )}
              {(PHASE_DATES[phase.key] ?? []).map(({ key, label }) => {
                const idx = order.indexOf(key);
                const prev = idx > 0 ? order[idx - 1] : null;
                const locked = sequential && !!prev && (!value[prev] || !!errors[prev]);
                const id = `${idPrefix}-${key}`;
                return (
                  <div key={key} className="space-y-1">
                    <Label htmlFor={id} className="text-xs font-semibold text-slate-700">{label} <span className="text-red-600">*</span></Label>
                    <Input id={id} type="date" value={value[key]} min={milestoneMin(value, key)} disabled={locked}
                      aria-invalid={!!errors[key]} aria-describedby={errors[key] ? `${id}-err` : undefined}
                      onChange={(e) => onChange({ ...value, [key]: e.target.value })}
                      className={`text-xs ${errors[key] ? "border-red-500 focus-visible:ring-red-500" : ""}`} />
                    {errors[key] ? <p id={`${id}-err`} role="alert" className="text-xs text-red-600">{errors[key]}</p>
                      : locked ? <p className="text-xs text-slate-400">Nhập đúng ngày trước để mở.</p> : null}
                  </div>
                );
              })}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function GuidanceFields({ number, date, onChange, disabled = false, idPrefix, showErrors = true }: {
  number: string;
  date: string;
  onChange: (next: { number: string; date: string }) => void;
  disabled?: boolean;
  idPrefix: string;
  showErrors?: boolean;
}) {
  const errors = showErrors ? guidanceErrors(number, date) : {};
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <div className="space-y-1 sm:col-span-2">
        <Label htmlFor={`${idPrefix}-no`} className="text-xs font-semibold text-slate-700">
          Số công văn hướng dẫn của Trường <span className="text-red-600">*</span>
        </Label>
        <Input id={`${idPrefix}-no`} value={number} disabled={disabled} placeholder="VD: 1234/ĐHCN-TCHC"
          aria-invalid={!!errors.number} onChange={(e) => onChange({ number: e.target.value, date })}
          className={`text-xs ${errors.number ? "border-red-500" : ""}`} />
        {errors.number && <p role="alert" className="text-xs text-red-600">{errors.number}</p>}
      </div>
      <div className="space-y-1">
        <Label htmlFor={`${idPrefix}-date`} className="text-xs font-semibold text-slate-700">
          Ngày công văn <span className="text-red-600">*</span>
        </Label>
        <Input id={`${idPrefix}-date`} type="date" value={date} disabled={disabled}
          aria-invalid={!!errors.date} onChange={(e) => onChange({ number, date: e.target.value })}
          className={`text-xs ${errors.date ? "border-red-500" : ""}`} />
        {errors.date && <p role="alert" className="text-xs text-red-600">{errors.date}</p>}
      </div>
    </div>
  );
}
