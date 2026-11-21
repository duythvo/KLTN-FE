import { useState } from "react";
import { useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Download, Loader2, PenLine, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/common/PageHeader";
import SignatureCaptureModal from "@/components/common/SignatureCaptureModal";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/context/AuthContext";
import { evaluationApi, type MinutesInfo } from "@/features/evaluation/api";
import { agreement, UNIT_TITLE_LABEL } from "@/features/evaluation/exportUnitDossier";
import { exportForm } from "@/features/evaluation/formTemplates";
import { getErrorMessage } from "@/lib/utils";

const vnDate = (iso: string) => (iso ? iso.split("-").reverse().join("/") : "—");

/** Giá trị Mẫu 2 để thư ký xem trước (chưa có chữ ký Trưởng đơn vị — ký khi nộp). */
function minutesValues(m: MinutesInfo, secretarySignature: string) {
  const [y = "", mo = "", d = ""] = m.meetingDate.split("-");
  const [h = "", mi = ""] = m.meetingEndTime.split(":");
  return {
    departmentName: m.departmentName, academicYear: m.academicYear,
    signDay: d, signMonth: mo, signYear: y, meetingDay: d, meetingMonth: mo, meetingYear: y,
    meetingLocation: m.meetingLocation, endHour: h, endMinute: mi,
    attendeeText: m.attendeeCount != null ? `${m.attendeeCount} người` : "",
    absentText: m.absentCount != null ? `${m.absentCount} người` : "",
    chairmanName: m.chairmanName, chairmanPosition: "", secretaryName: m.secretaryName, secretaryPosition: "",
    unitTitle: (m.unitTitleProposed && UNIT_TITLE_LABEL[m.unitTitleProposed]) || "",
    ldttCount: m.ldttCount, cstdcsCount: m.cstdcsCount,
    secretarySignature, leaderSignature: "",
    ...agreement(m.agreeCount === "" ? null : Number(m.agreeCount), m.attendeeCount),
  };
}

/** Thư ký cuộc họp xem biên bản họp thi đua (Mẫu 2) và ký bằng chữ ký Profile, hoặc báo sai (PHASE-14). */
export default function MinutesSignPage() {
  const { id = "" } = useParams();
  const { user, refreshUser } = useAuth();
  const cache = useQueryClient();
  const [drawing, setDrawing] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");

  const minutes = useQuery({ queryKey: ["minutes", id], queryFn: () => evaluationApi.getMinutes(id), enabled: !!id });
  const done = (m: MinutesInfo) => cache.setQueryData(["minutes", id], m);
  const sign = useMutation({
    mutationFn: (signature?: string) => evaluationApi.signMinutes(id, signature),
    onSuccess: async (m) => { done(m); setDrawing(false); toast.success("Đã ký biên bản."); await refreshUser(); },
    onError: (e) => toast.error(getErrorMessage(e, "Không ký được biên bản.")),
  });
  const reject = useMutation({
    mutationFn: () => evaluationApi.rejectMinutes(id, reason.trim()),
    onSuccess: (m) => { done(m); setRejecting(false); setReason(""); toast.success("Đã báo Trưởng đơn vị sửa biên bản."); },
    onError: (e) => toast.error(getErrorMessage(e, "Không gửi được.")),
  });

  const m = minutes.data;
  const preview = async () => {
    if (!m) return;
    try {
      await exportForm("MAU_2_BIEN_BAN", minutesValues(m, m.signed ? user?.signatureUrl ?? "" : ""), `Bien_ban_hop_thi_dua_${m.departmentName}.docx`);
    } catch {
      toast.error("Không tạo được file biên bản.");
    }
  };
  const canAct = !!m && m.editable && m.requested && !m.signed;

  return (
    <main className="mx-auto w-full max-w-3xl space-y-4">
      <PageHeader title="Ký biên bản họp thi đua" breadcrumbs={[{ label: "Đánh giá & Thi đua" }, { label: "Ký biên bản họp" }]} />

      {minutes.isPending && <p role="status" className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="h-4 w-4 animate-spin" />Đang tải biên bản…</p>}
      {minutes.isError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{getErrorMessage(minutes.error, "Không tải được biên bản.")}</p>}

      {m && (
        <>
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <h2 className="text-base font-semibold text-slate-900">{m.departmentName} — {m.periodName}</h2>
            <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              {([
                ["Ngày họp", vnDate(m.meetingDate)],
                ["Giờ kết thúc", m.meetingEndTime || "—"],
                ["Địa điểm", m.meetingLocation || "—"],
                ["Có mặt / vắng", `${m.attendeeCount ?? "—"} / ${m.absentCount ?? "—"} người`],
                ["Nhất trí", m.agreeCount && m.attendeeCount ? `${m.agreeCount}/${m.attendeeCount} người — ${agreement(Number(m.agreeCount), m.attendeeCount).agreeRatio}%` : "—"],
                ["Chủ trì", m.chairmanName || "—"],
                ["Thư ký", m.secretaryName || "—"],
                ["Danh hiệu tập thể", (m.unitTitleProposed && UNIT_TITLE_LABEL[m.unitTitleProposed]) || "Không đề nghị"],
                ["Đề nghị LĐTT / CSTĐCS", `${m.ldttCount} / ${m.cstdcsCount} cá nhân`],
              ] as const).map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3 border-b border-slate-100 py-1">
                  <dt className="text-slate-500">{k}</dt><dd className="text-right font-medium text-slate-900">{v}</dd>
                </div>
              ))}
            </dl>
            <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => void preview()}><Download className="h-4 w-4" />Tải biên bản xem trước</Button>
          </section>

          {m.signed ? (
            <p role="status" className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-800">
              <CheckCircle2 className="h-4 w-4" />Bạn đã ký biên bản{m.signedAt && ` lúc ${new Date(m.signedAt).toLocaleString("vi-VN")}`}.
            </p>
          ) : !m.editable ? (
            <p role="status" className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">Hồ sơ đã nộp — không ký được nữa.</p>
          ) : !m.requested ? (
            <p role="status" className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
              <TriangleAlert className="h-4 w-4" />{m.rejectReason ? `Bạn đã báo sai: "${m.rejectReason}". Chờ đơn vị sửa và gửi lại.` : "Đơn vị chưa gửi yêu cầu ký."}
            </p>
          ) : null}

          {canAct && (
            <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              {user?.signatureUrl ? (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <img src={user.signatureUrl} alt="Chữ ký trong Profile của bạn" className="max-h-20 max-w-[200px] rounded border border-slate-200 bg-slate-50 object-contain p-1" />
                  <p className="text-sm text-slate-700">Chữ ký trong Profile của bạn sẽ được chèn vào ô <strong>Thư ký</strong> của biên bản.</p>
                </div>
              ) : (
                <p className="text-sm text-amber-800">Bạn chưa có chữ ký trong Profile. Bấm <strong>Ký biên bản</strong> để vẽ / tải ảnh chữ ký — chữ ký được lưu vào Profile luôn.</p>
              )}
              <div className="flex flex-wrap gap-2">
                <Button type="button" className="bg-[#21409A] text-white hover:bg-[#1a347d]" disabled={sign.isPending}
                  onClick={() => (user?.signatureUrl ? sign.mutate(undefined) : setDrawing(true))}>
                  {sign.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <PenLine className="h-4 w-4" />}Ký biên bản
                </Button>
                <Button type="button" variant="outline" className="text-red-700" onClick={() => setRejecting((v) => !v)}>Báo sai</Button>
              </div>
              {rejecting && (
                <div className="space-y-2">
                  <label htmlFor="reject-reason" className="text-sm font-medium text-slate-800">Nội dung cần sửa</label>
                  <Textarea id="reject-reason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="VD: Giờ kết thúc là 16:30, không phải 16:00" />
                  <Button type="button" size="sm" variant="outline" className="text-red-700" disabled={!reason.trim() || reject.isPending} onClick={() => reject.mutate()}>Gửi Trưởng đơn vị</Button>
                </div>
              )}
            </section>
          )}
        </>
      )}

      <SignatureCaptureModal open={drawing} onOpenChange={setDrawing} mode="profile" onConfirm={(sig) => sign.mutate(sig)}
        title="Chữ ký của bạn" description="Chữ ký được lưu vào Profile và chèn vào biên bản họp." />
    </main>
  );
}
