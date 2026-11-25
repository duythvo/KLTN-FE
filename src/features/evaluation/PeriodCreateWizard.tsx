import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, CalendarRange, Check, ClipboardCheck, FileStack, Layers, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { StepperBar } from "@/components/common/StepperBar";
import { SectionHeader } from "@/components/common/SectionHeader";
import { PhaseTimeline } from "@/components/common/PhaseTimeline";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EVALUATION_ADMIN_MESSAGES as MSG } from "@/constants/messages-evaluation-admin";
import { evaluationApi } from "@/features/evaluation/api";
import { GuidanceFields, MilestoneFields, PhaseFields } from "@/features/evaluation/periodForm";
import { EMPTY_MILESTONES, dayToIso, guidanceErrors, isoToDay, milestonesValid, normalizeAcademicYear, type Milestones } from "@/features/evaluation/periodMilestones";
import { formTemplateApi } from "@/features/evaluation/formTemplates";
import { PeriodTemplatePicker } from "@/features/evaluation/PeriodTemplatePicker";
import { missingTemplateCodes } from "@/features/evaluation/periodTemplateRules";
import { NO_SCHOOL } from "@/features/evaluation/schoolMode";
import { defaultPhases, evaluationStageItems } from "@/features/evaluation/stages";
import { getErrorMessage } from "@/lib/utils";
import type { PeriodPhase, PeriodResponseDto } from "@/services/evaluation.types";

const STEPS = ["Thông tin cơ bản", NO_SCHOOL ? "Giai đoạn & thời gian" : "Mốc thời gian", "Biểu mẫu", "Xem lại & hoàn tất"];
const LAST = STEPS.length;
const periodName = (year: string) => `Đánh giá, phân loại viên chức và xét thi đua năm học ${year}`;
const pick = (d: Milestones): Milestones => ({
  ratingDeadline: d.ratingDeadline, startDate: d.startDate, personalDeadline: d.personalDeadline, reviewDeadline: d.reviewDeadline, unitDeadline: d.unitDeadline,
});

const milestonesOf = (p: PeriodResponseDto): Milestones => ({
  ratingDeadline: isoToDay(p.ratingDeadline), startDate: isoToDay(p.startDate), personalDeadline: isoToDay(p.personalDeadline),
  reviewDeadline: isoToDay(p.reviewDeadline), unitDeadline: isoToDay(p.unitDeadline),
});

/**
 * Tạo đợt đánh giá thi đua — trang wizard cùng bố cục tạo đợt sáng kiến (thanh bước, mỗi bước một khung, nút điều hướng trong khung).
 * editing: đợt nháp cần sửa — mở lại đúng wizard này, điền sẵn thông tin, giai đoạn, biểu mẫu đã lưu.
 */
export function PeriodCreateWizard({ onCancel, onCreated, editing }: { onCancel: () => void; onCreated: () => void; editing?: PeriodResponseDto }) {
  const [step, setStep] = useState(1);
  const original = editing ? milestonesOf(editing) : undefined;
  const [form, setForm] = useState(() => editing ? {
    academicYear: editing.academicYear ?? "", name: editing.name ?? "", guidanceDocNumber: editing.guidanceDocNumber ?? "",
    guidanceDocDate: isoToDay(editing.guidanceDocDate), ...milestonesOf(editing),
  } : { academicYear: "", name: "", guidanceDocNumber: "", guidanceDocDate: "", ...EMPTY_MILESTONES });
  const [phases, setPhases] = useState<PeriodPhase[]>(() =>
    defaultPhases().map((d) => ({ ...d, ...(editing?.phases ?? []).find((x) => x.key === d.key) })));
  const [templates, setTemplates] = useState<Record<string, string>>({});
  // sửa đợt nháp: mẫu đã ghim cho đợt (mã chức năng / "BO_SUNG:<id>" → id mẫu)
  useEffect(() => {
    if (!editing) return;
    formTemplateApi.periodTemplates(editing.id)
      .then((pins) => setTemplates(Object.fromEntries(pins.map((p) => [p.code, p.templateId]))))
      .catch(() => toast.error("Không tải được biểu mẫu của đợt."));
  }, [editing]);
  const [submitting, setSubmitting] = useState(false);

  const yearOk = normalizeAcademicYear(form.academicYear) !== null;
  const step1Ok = yearOk && !!form.name.trim() && Object.keys(guidanceErrors(form.guidanceDocNumber, form.guidanceDocDate)).length === 0;
  const step2Ok = milestonesValid(pick(form), original) && (!NO_SCHOOL || phases.every((p) => p.name.trim()));
  // bước Biểu mẫu: mỗi giai đoạn phải đủ mẫu bắt buộc
  const step3Ok = missingTemplateCodes(templates).length === 0;
  const canGoTo = (s: number) => s === 1 || (s === 2 && step1Ok) || (s === 3 && step1Ok && step2Ok) || (s >= 4 && step1Ok && step2Ok && step3Ok);
  const next = () => {
    if (canGoTo(step + 1)) setStep(step + 1);
    else toast.error(step === 1 ? "Nhập năm học (vd 2026-2027), tên đợt, số và ngày công văn."
      : step === 3 ? "Mỗi giai đoạn phải chọn đủ các mẫu bắt buộc."
      : "Nhập đủ tên và ngày các giai đoạn (theo thứ tự, không trùng ngày) và sửa các ngày đang báo lỗi.");
  };

  const create = async () => {
    if (!step1Ok || !step2Ok) { toast.error(MSG.periodRequiredFields); return; }
    if (!step3Ok) { toast.error("Mỗi giai đoạn phải chọn đủ các mẫu bắt buộc."); setStep(3); return; }
    setSubmitting(true);
    try {
      const payload = {
        academicYear: normalizeAcademicYear(form.academicYear) ?? form.academicYear,
        name: form.name.trim(),
        guidanceDocNumber: form.guidanceDocNumber.trim(),
        guidanceDocDate: new Date(form.guidanceDocDate).toISOString(),
        ratingDeadline: NO_SCHOOL || !form.ratingDeadline ? undefined : dayToIso("ratingDeadline", form.ratingDeadline),
        phases: NO_SCHOOL ? phases.map((p) => ({ ...p, name: p.name.trim(), description: p.description.trim() })) : undefined,
        templates,
        startDate: dayToIso("startDate", form.startDate),
        personalDeadline: dayToIso("personalDeadline", form.personalDeadline),
        reviewDeadline: dayToIso("reviewDeadline", form.reviewDeadline),
        unitDeadline: dayToIso("unitDeadline", form.unitDeadline),
      };
      if (editing) {
        await evaluationApi.updatePeriod(editing.id, payload);
        await formTemplateApi.pinPeriodTemplates(editing.id, templates);
        toast.success("Đã lưu thay đổi của đợt.");
      } else {
        await evaluationApi.createPeriod(payload);
        toast.success(MSG.createPeriodSuccess);
      }
      onCreated();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, editing ? "Không lưu được thay đổi." : MSG.createPeriodFailed));
    } finally {
      setSubmitting(false);
    }
  };

  const nav = (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
      {step > 1 ? (
        <Button type="button" variant="outline" size="sm" onClick={() => setStep(step - 1)} className="h-8 gap-1.5 text-xs font-medium">
          <ArrowLeft className="h-3.5 w-3.5" />Quay lại bước {step - 1}
        </Button>
      ) : <span />}
      {step < LAST ? (
        <Button type="button" size="sm" onClick={next} className="h-8 gap-1.5 bg-[#21409A] text-xs font-semibold text-white hover:bg-[#1b347d]">
          Tiếp theo<ArrowRight className="h-3.5 w-3.5" />
        </Button>
      ) : (
        <Button type="button" size="sm" onClick={() => void create()} disabled={submitting} className="h-8 gap-1.5 bg-[#21409A] text-xs font-semibold text-white hover:bg-[#1b347d]">
          {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}{editing ? "Lưu thay đổi" : "Tạo đợt"}
        </Button>
      )}
    </div>
  );
  const chosen = Object.keys(templates);

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200/90 bg-white px-3.5 py-2.5 shadow-2xs">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-semibold text-primary">{editing ? `Chỉnh sửa đợt: ${editing.name}` : "Tạo đợt đánh giá mới"}</h3>
            <span className="text-[13px] font-medium text-[#21409A]">Bước {step}/{LAST}: {STEPS[step - 1]}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={onCancel} className="h-9 gap-1 border border-slate-200 px-3 text-sm text-slate-700">
              <ArrowLeft className="h-3 w-3" />Quay lại
            </Button>
            {step === LAST && (
              <Button type="button" size="sm" onClick={() => void create()} disabled={submitting} className="h-9 gap-1 bg-[#21409A] px-3 text-sm font-semibold text-white hover:bg-[#21409A]/90">
                {submitting ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}{editing ? "Lưu thay đổi" : "Tạo đợt"}
              </Button>
            )}
          </div>
        </div>
        <StepperBar steps={STEPS} current={step} onStep={setStep} canGoTo={canGoTo} />
      </div>

      {step === 1 && (
        <Card className="border-slate-200/90 bg-white shadow-2xs">
          <CardContent className="space-y-3 p-4 sm:p-5">
            <SectionHeader icon={Layers} title="Thông tin cơ bản" />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <Label htmlFor="period-year" className="text-xs font-semibold text-slate-700">Năm học <span className="text-red-600">*</span></Label>
                <Input id="period-year" value={form.academicYear} placeholder="VD: 2026-2027" className="mt-1 text-sm"
                  onChange={(e) => setForm({ ...form, academicYear: e.target.value, name: periodName(e.target.value) })}
                  onBlur={(e) => { const y = normalizeAcademicYear(e.target.value); if (y) setForm((f) => ({ ...f, academicYear: y, name: periodName(y) })); }} />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="period-name" className="text-xs font-semibold text-slate-700">Tên đợt <span className="text-red-600">*</span></Label>
                <Input id="period-name" value={form.name} className="mt-1 text-sm" placeholder="Đánh giá, phân loại viên chức năm học…"
                  onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
            </div>
            {form.academicYear.trim() && !yearOk && <p role="alert" className="text-xs text-red-600">Năm học gồm hai năm liền nhau, ví dụ 2026-2027.</p>}
            <GuidanceFields idPrefix="create-guidance" number={form.guidanceDocNumber} date={form.guidanceDocDate}
              showErrors={!!(form.guidanceDocNumber || form.guidanceDocDate)}
              onChange={(g) => setForm({ ...form, guidanceDocNumber: g.number, guidanceDocDate: g.date })} />
            <p className="text-xs text-slate-500">In vào Tờ trình (Mẫu 1) của các đơn vị: "Thực hiện Công văn số … ngày …".</p>
            {nav}
          </CardContent>
        </Card>
      )}

      {step === 2 && (
        <Card className="border-slate-200/90 bg-white shadow-2xs">
          <CardContent className="space-y-3 p-4 sm:p-5">
            <SectionHeader icon={CalendarRange} title={STEPS[1]} />
            <p className="text-sm text-slate-700">Các giai đoạn đi theo thứ tự cố định; ngày từ hôm nay trở đi, ngày sau phải sau ngày trước, hạn tính đến hết ngày đó.</p>
            {NO_SCHOOL ? (
              <PhaseFields idPrefix="create" value={pick(form)} original={original} sequential={!editing} onChange={(m) => setForm({ ...form, ...m })} phases={phases} onPhasesChange={setPhases} />
            ) : (
              <MilestoneFields idPrefix="create" value={pick(form)} onChange={(m) => setForm({ ...form, ...m })} />
            )}
            {nav}
          </CardContent>
        </Card>
      )}

      {step === 3 && (
        <Card className="border-slate-200/90 bg-white shadow-2xs">
          <CardContent className="space-y-3 p-4 sm:p-5">
            <SectionHeader icon={FileStack} title="Biểu mẫu áp dụng" />
            <PeriodTemplatePicker value={templates} onChange={setTemplates} />
            {nav}
          </CardContent>
        </Card>
      )}

      {step === 4 && (
        <Card className="border-slate-200/90 bg-white shadow-2xs">
          <CardContent className="space-y-3 p-4 sm:p-5">
            <SectionHeader icon={ClipboardCheck} title="Xem lại & hoàn tất" />
            <dl className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm sm:grid-cols-2">
              <div><dt className="text-xs text-slate-500">Năm học</dt><dd className="font-semibold text-[#21409A]">{form.academicYear}</dd></div>
              <div><dt className="text-xs text-slate-500">Tên đợt</dt><dd className="font-medium text-slate-900">{form.name}</dd></div>
              <div><dt className="text-xs text-slate-500">Công văn hướng dẫn</dt>
                <dd className="font-medium text-slate-900">Số {form.guidanceDocNumber} ngày {form.guidanceDocDate ? new Date(form.guidanceDocDate).toLocaleDateString("vi-VN") : ""}</dd></div>
              <div><dt className="text-xs text-slate-500">Biểu mẫu</dt>
                <dd className="font-medium text-slate-900">{chosen.filter((k) => !k.startsWith("BO_SUNG:")).length} mẫu bắt buộc · {chosen.filter((k) => k.startsWith("BO_SUNG:")).length} mẫu bổ sung</dd></div>
            </dl>
            <PhaseTimeline title="Các giai đoạn" progress={0} items={evaluationStageItems({
              id: "new", academicYear: form.academicYear, name: form.name, status: "DRAFT", createdAt: "",
              ratingDeadline: form.ratingDeadline, startDate: form.startDate, personalDeadline: form.personalDeadline,
              reviewDeadline: form.reviewDeadline, unitDeadline: form.unitDeadline, phases: NO_SCHOOL ? phases : null,
            })} />
            <p className="text-xs text-slate-500">Tạo xong đợt ở trạng thái Nháp — kiểm tra lại rồi bấm Phát hành ở danh sách đợt.</p>
            {nav}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
