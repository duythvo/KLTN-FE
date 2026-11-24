import { PageLoading } from "@/components/common/PageLoading";
import { useState } from "react";
import { useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Eye, Loader2, PenLine, Save, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/common/PageHeader";
import SignatureCaptureModal from "@/components/common/SignatureCaptureModal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/context/AuthContext";
import { evaluationApi, type MinutesInfo } from "@/features/evaluation/api";
import { DocumentPreviewDialog, type PreviewDoc } from "@/features/evaluation/components/DocumentPreviewDialog";
import { agreement, UNIT_TITLE_LABEL } from "@/features/evaluation/exportUnitDossier";
import { fillForm } from "@/features/evaluation/formTemplates";
import { getErrorMessage } from "@/lib/utils";
import { IndividualReviewPanel } from "@/features/evaluation/meeting/IndividualReviewPanel";

type Form = { meetingDate: string; meetingLocation: string; meetingEndTime: string; meetingAgreeCount: string; chairmanPosition: string; secretaryPosition: string };
const formOf = (m: MinutesInfo): Form => ({
  meetingDate: m.meetingDate ?? "", meetingLocation: m.meetingLocation ?? "", meetingEndTime: m.meetingEndTime ?? "",
  meetingAgreeCount: m.agreeCount ?? "", chairmanPosition: m.chairmanPosition ?? "", secretaryPosition: m.secretaryPosition ?? "",
});

/** Giá trị Mẫu 2 để xem trước (chữ ký Trưởng đơn vị điền khi nộp). */
function minutesValues(m: MinutesInfo, f: Form, secretarySignature: string) {
  const [y = "", mo = "", d = ""] = f.meetingDate.split("-");
  const [h = "", mi = ""] = f.meetingEndTime.split(":");
  return {
    departmentName: m.departmentName, academicYear: m.academicYear,
    signDay: d, signMonth: mo, signYear: y, meetingDay: d, meetingMonth: mo, meetingYear: y,
    meetingLocation: f.meetingLocation, endHour: h, endMinute: mi,
    attendeeText: m.attendeeCount != null ? `${m.attendeeCount} người` : "",
    absentText: m.absentCount != null ? `${m.absentCount} người` : "",
    chairmanName: m.chairmanName, chairmanPosition: f.chairmanPosition, secretaryName: m.secretaryName, secretaryPosition: f.secretaryPosition,
    unitTitle: (m.unitTitleProposed && UNIT_TITLE_LABEL[m.unitTitleProposed]) || "",
    ldttCount: m.ldttCount, cstdcsCount: m.cstdcsCount,
    secretarySignature, leaderSignature: "",
    ...agreement(f.meetingAgreeCount === "" ? null : Number(f.meetingAgreeCount), m.attendeeCount),
  };
}

/**
 * Thư ký cuộc họp (giảng viên Trưởng khoa chọn — quyền theo hồ sơ, không cần vai trò) điền thông tin cuộc họp
 * và ký biên bản họp thi đua (Mẫu 2) bằng chữ ký Profile (PHASE-16 D). Quản lý đơn vị cũng mở được trang này để sửa.
 */
export default function MinutesSignPage() {
  const { id = "" } = useParams();
  const { user, refreshUser } = useAuth();
  const cache = useQueryClient();
  const [drawing, setDrawing] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  // bản đang sửa gắn với dữ liệu máy chủ lúc bắt đầu sửa; máy chủ đổi (lưu / ký xong) thì bỏ bản sửa
  const [edit, setEdit] = useState<{ base: string; form: Form } | null>(null);
  const [preview, setPreview] = useState<PreviewDoc | null>(null);
  const [previewing, setPreviewing] = useState(false);

  const minutes = useQuery({ queryKey: ["minutes", id], queryFn: () => evaluationApi.getMinutes(id), enabled: !!id });
  const m = minutes.data;
  // thư ký cuộc họp điều hành bỏ phiếu ngay tại trang này (trưởng đơn vị / thư ký dùng trang đơn vị)
  const staff = useQuery({
    queryKey: ["minutes-staff", m?.periodId, m?.departmentId],
    queryFn: () => evaluationApi.getDepartmentEvaluations(m!.departmentId, m!.periodId),
    enabled: !!m?.isSecretary && !!m.periodId && !!m.departmentId,
  });
  const base = m ? JSON.stringify(formOf(m)) : "";
  const form: Form | null = !m ? null : edit && edit.base === base ? edit.form : formOf(m);
  const done = (next: MinutesInfo) => cache.setQueryData(["minutes", id], next);
  const dirty = !!form && JSON.stringify(form) !== base;

  const save = useMutation({
    mutationFn: () => evaluationApi.saveMinutesInfo(id, form!),
    onSuccess: (next) => { done(next); toast.success(next.signed ? "Đã lưu." : "Đã lưu thông tin cuộc họp."); },
    onError: (e) => toast.error(getErrorMessage(e, "Không lưu được.")),
  });
  const sign = useMutation({
    mutationFn: (signature?: string) => evaluationApi.signMinutes(id, signature),
    onSuccess: async (next) => { done(next); setDrawing(false); toast.success("Đã ký biên bản."); await refreshUser(); },
    onError: (e) => toast.error(getErrorMessage(e, "Không ký được biên bản.")),
  });
  const reject = useMutation({
    mutationFn: () => evaluationApi.rejectMinutes(id, reason.trim()),
    onSuccess: (next) => { done(next); setRejecting(false); setReason(""); toast.success("Đã báo Trưởng đơn vị."); },
    onError: (e) => toast.error(getErrorMessage(e, "Không gửi được.")),
  });

  const openPreview = async () => {
    if (!m || !form) return;
    setPreviewing(true);
    try {
      const blob = await fillForm("MAU_2_BIEN_BAN", minutesValues(m, form, m.signed ? user?.signatureUrl ?? "" : ""), undefined, { dossierId: id });
      setPreview({ title: `Biên bản họp thi đua — ${m.departmentName}`, fileName: `Bien_ban_hop_thi_dua_${m.departmentName}.docx`, kind: "docx", blob });
    } catch {
      toast.error("Không tạo được bản xem trước.");
    } finally {
      setPreviewing(false);
    }
  };

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    form && setEdit({ base, form: { ...form, [k]: k === "meetingAgreeCount" ? e.target.value.replace(/\D/g, "") : e.target.value } });
  const canEdit = !!m?.canEdit;
  const canSign = !!m && m.isSecretary && m.editable && !m.signed && !dirty && m.signBlockers.length === 0;
  const ratio = form?.meetingAgreeCount && m?.attendeeCount ? agreement(Number(form.meetingAgreeCount), m.attendeeCount).agreeRatio : null;

  return (
    <main className="mx-auto w-full max-w-5xl space-y-4">
      <PageHeader title="Biên bản họp thi đua" breadcrumbs={[{ label: "Đánh giá & Thi đua" }, { label: "Biên bản họp" }]} />

      {minutes.isPending && <PageLoading text="Đang tải biên bản…" />}
      {minutes.isError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{getErrorMessage(minutes.error, "Không tải được biên bản.")}</p>}

      {m && form && (
        <>
          {m.isSecretary && !m.signed && m.editable && (
            <p className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-[#21409A]">
              Bạn được Trưởng đơn vị chọn làm <strong>thư ký cuộc họp</strong>. Điền thông tin cuộc họp, bấm <strong>Lưu</strong>, xem trước biên bản rồi <strong>Ký biên bản</strong>.
            </p>
          )}

          {m.isSecretary && staff.data && (
            <section aria-label="Điều hành cuộc họp" className="space-y-2">
              <h2 className="text-base font-semibold text-primary">Điều hành bỏ phiếu</h2>
              <IndividualReviewPanel periodId={m.periodId} departmentId={m.departmentId} evaluations={staff.data} readOnly={!m.editable}
                onChanged={() => { void staff.refetch(); void minutes.refetch(); }} onDone={() => { void minutes.refetch(); }} />
            </section>
          )}

          <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <h2 className="text-base font-semibold text-primary">{m.departmentName} — {m.periodName}</h2>

            {/* phần thư ký điền */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="mm-date" className="text-xs font-semibold">Ngày họp <span className="text-red-600">*</span></Label>
                <Input id="mm-date" type="date" value={form.meetingDate} onChange={set("meetingDate")} disabled={!canEdit} className="bg-white" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="mm-end" className="text-xs font-semibold">Giờ kết thúc <span className="text-red-600">*</span></Label>
                <Input id="mm-end" type="time" value={form.meetingEndTime} onChange={set("meetingEndTime")} disabled={!canEdit} className="bg-white" />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="mm-loc" className="text-xs font-semibold">Địa điểm <span className="text-red-600">*</span></Label>
                <Input id="mm-loc" value={form.meetingLocation} onChange={set("meetingLocation")} disabled={!canEdit} className="bg-white" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="mm-agree" className="text-xs font-semibold">Số người nhất trí <span className="text-red-600">*</span></Label>
                <Input id="mm-agree" inputMode="numeric" value={form.meetingAgreeCount} onChange={set("meetingAgreeCount")} disabled={!canEdit} className="bg-white" />
                <p className="text-xs text-slate-500">{ratio != null ? `${form.meetingAgreeCount}/${m.attendeeCount} người — tỉ lệ ${ratio}%` : `Trên ${m.attendeeCount ?? "—"} người dự họp`}</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="mm-cp" className="text-xs font-semibold">Chức vụ chủ trì</Label>
                <Input id="mm-cp" value={form.chairmanPosition} onChange={set("chairmanPosition")} disabled={!canEdit} className="bg-white" placeholder="VD: Trưởng khoa" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="mm-sp" className="text-xs font-semibold">Chức vụ thư ký</Label>
                <Input id="mm-sp" value={form.secretaryPosition} onChange={set("secretaryPosition")} disabled={!canEdit} className="bg-white" placeholder="VD: Giảng viên" />
              </div>
            </div>

            {/* phần hệ thống tự lấy — chỉ đọc */}
            <dl className="grid grid-cols-1 gap-x-6 gap-y-1.5 rounded-lg bg-slate-50 p-3 text-sm sm:grid-cols-2">
              {([
                ["Có mặt / vắng", `${m.attendeeCount ?? "—"} / ${m.absentCount ?? "—"} người`],
                ["Chủ trì", m.chairmanName || "—"],
                ["Thư ký", m.secretaryName || "—"],
                ["Danh hiệu tập thể", (m.unitTitleProposed && UNIT_TITLE_LABEL[m.unitTitleProposed]) || "Không đề nghị"],
                ["Đề nghị LĐTT / CSTĐCS", `${m.ldttCount} / ${m.cstdcsCount} cá nhân`],
              ] as const).map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3"><dt className="text-slate-500">{k}</dt><dd className="text-right font-medium text-slate-900">{v}</dd></div>
              ))}
            </dl>
            <p className="text-xs text-slate-500">Phần xám do hệ thống lấy từ kết quả họp. Nếu sai, dùng "Báo Trưởng đơn vị sửa".</p>

            <div className="flex flex-wrap gap-2">
              {canEdit && (
                <Button type="button" variant={dirty ? "default" : "outline"} disabled={!dirty || save.isPending} onClick={() => save.mutate()}
                  className={dirty ? "bg-[#21409A] text-white hover:bg-[#1a347d]" : ""}>
                  {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}Lưu
                </Button>
              )}
              <Button type="button" variant="outline" disabled={previewing} onClick={() => void openPreview()}>
                {previewing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Eye className="h-4 w-4" />}Xem trước biên bản
              </Button>
            </div>
            {m.signed && canEdit && (
              <p className="text-xs text-amber-700">Biên bản đã ký: sửa và lưu bất kỳ thông tin nào thì chữ ký mất hiệu lực, thư ký phải ký lại.</p>
            )}
          </section>

          {m.signed ? (
            <p role="status" className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-800">
              <CheckCircle2 className="h-4 w-4" />{m.isSecretary ? "Bạn" : m.secretaryName} đã ký biên bản{m.signedAt && ` lúc ${new Date(m.signedAt).toLocaleString("vi-VN")}`}.
            </p>
          ) : !m.editable ? (
            <p role="status" className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">Hồ sơ đã nộp — không sửa / ký được nữa.</p>
          ) : m.isSecretary ? (
            <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              {dirty && <p className="text-sm text-amber-700">Bạn có thay đổi chưa lưu — bấm Lưu trước khi ký.</p>}
              {m.signBlockers.length > 0 && (
                <div className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                  <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                  <div><p className="font-medium">Chưa ký được:</p><ul className="list-disc pl-4">{m.signBlockers.map((b) => <li key={b}>{b}</li>)}</ul></div>
                </div>
              )}
              {user?.signatureUrl ? (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <img src={user.signatureUrl} alt="Chữ ký trong Profile của bạn" className="max-h-20 max-w-[200px] rounded border border-slate-200 bg-slate-50 object-contain p-1" />
                  <p className="text-sm text-slate-700">Chữ ký trong Profile của bạn sẽ được chèn vào ô <strong>Thư ký</strong> của biên bản.</p>
                </div>
              ) : (
                <p className="text-sm text-amber-800">Bạn chưa có chữ ký trong Profile. Bấm <strong>Ký biên bản</strong> để vẽ / tải ảnh chữ ký — chữ ký được lưu vào Profile luôn.</p>
              )}
              <div className="flex flex-wrap gap-2">
                <Button type="button" className="bg-[#21409A] text-white hover:bg-[#1b347d]" disabled={!canSign || sign.isPending}
                  onClick={() => (user?.signatureUrl ? sign.mutate(undefined) : setDrawing(true))}>
                  {sign.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <PenLine className="h-4 w-4" />}Ký biên bản
                </Button>
                <Button type="button" variant="outline" className="text-red-700" onClick={() => setRejecting((v) => !v)}>Báo Trưởng đơn vị sửa</Button>
              </div>
              {rejecting && (
                <div className="space-y-2">
                  <label htmlFor="reject-reason" className="text-sm font-medium text-slate-800">Nội dung cần sửa (phần hệ thống tự lấy)</label>
                  <Textarea id="reject-reason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="VD: Số người đề nghị LĐTT chưa đúng" />
                  <Button type="button" size="sm" variant="outline" className="text-red-700" disabled={!reason.trim() || reject.isPending} onClick={() => reject.mutate()}>Gửi Trưởng đơn vị</Button>
                </div>
              )}
              {m.rejectReason && <p className="text-xs text-slate-500">Lần báo gần nhất: "{m.rejectReason}"</p>}
            </section>
          ) : (
            <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">Đang chờ {m.secretaryName || "thư ký cuộc họp"} ký biên bản.</p>
          )}
        </>
      )}

      <SignatureCaptureModal open={drawing} onOpenChange={setDrawing} mode="profile" onConfirm={(sig) => sign.mutate(sig)}
        title="Chữ ký của bạn" description="Chữ ký được lưu vào Profile và chèn vào biên bản họp." />
      <DocumentPreviewDialog doc={preview} onClose={() => setPreview(null)} />
    </main>
  );
}
