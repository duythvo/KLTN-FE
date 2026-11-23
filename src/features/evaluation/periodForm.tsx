import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MILESTONES, guidanceErrors, localDay, milestoneErrors, todayStart, type Milestones } from "./periodMilestones";

export function MilestoneFields({ value, onChange, original, extendOnly = false, sequential = true, idPrefix }: {
  value: Milestones;
  onChange: (next: Milestones) => void;
  /** Giá trị đã lưu (sửa đợt): mốc không đổi thì không bắt "từ hôm nay". */
  original?: Milestones;
  /** Đợt đã phát hành: chỉ được lùi mốc. */
  extendOnly?: boolean;
  /** Nhập xong mốc trước mới mở mốc sau. */
  sequential?: boolean;
  idPrefix: string;
}) {
  const errors = milestoneErrors(value, original, extendOnly);
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {MILESTONES.map(({ key, label, hint, dateOnly }, i) => {
        const prev = i > 0 ? MILESTONES[i - 1].key : null;
        const locked = sequential && !!prev && (!value[prev] || !!errors[prev]);
        const floor = extendOnly ? original?.[key] : todayStart();
        const min = prev && value[prev] && (!floor || value[prev] > floor) ? value[prev] : floor;
        const id = `${idPrefix}-${key}`;
        return (
          <div key={key} className="space-y-1">
            <Label htmlFor={id} className="text-xs font-semibold text-slate-700">
              {i + 1}. {label} <span className="text-red-600">*</span>
            </Label>
            <Input id={id} type={dateOnly ? "date" : "datetime-local"} value={dateOnly ? value[key].slice(0, 10) : value[key]}
              min={(dateOnly ? min?.slice(0, 10) : min) || undefined} disabled={locked}
              aria-invalid={!!errors[key]} aria-describedby={errors[key] ? `${id}-err` : undefined}
              onChange={(e) => onChange({ ...value, [key]: dateOnly && e.target.value ? `${e.target.value}T00:00` : e.target.value })}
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
        <Input id={`${idPrefix}-date`} type="date" value={date} disabled={disabled} max={localDay(new Date())}
          aria-invalid={!!errors.date} onChange={(e) => onChange({ number, date: e.target.value })}
          className={`text-xs ${errors.date ? "border-red-500" : ""}`} />
        {errors.date && <p role="alert" className="text-xs text-red-600">{errors.date}</p>}
      </div>
    </div>
  );
}
