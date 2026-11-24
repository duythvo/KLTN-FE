import { PageLoading } from "@/components/common/PageLoading";
import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Download, FileSignature,  XCircle } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/common/PageHeader";
import { useConfirmDialog } from "@/components/common/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/context/AuthContext";
import { evaluationApi, type FinalList, type SchoolDecision } from "@/features/evaluation/api";
import { decisionDay, RATING_LABELS } from "@/features/evaluation/exportDossier";
import { exportForm } from "@/features/evaluation/formTemplates";
import { getErrorMessage } from "@/lib/utils";
import type { PeriodResponseDto } from "@/services/evaluation.types";
import { SIMPLE_SCHOOL } from "@/features/evaluation/schoolMode";

/**
 * PHASE-15 ③④ — Chốt danh sách và ký ban hành quyết định.
 * Chủ tịch Hội đồng trường ký 1 lần bằng chữ ký Profile: QĐ + mục IV mọi Mẫu 01/02 + phần BGH mọi Mẫu 07; ký là công bố.
 */
export default function CouncilDecisionIssuancePage() {
  const { user } = useAuth();
  const isChair = !!user?.roles?.some((r) => r.name === "CHU_TICH_HD_TRUONG");
  // chế độ đơn giản: TC-HC ghi nhận QĐ giấy (không ký trên hệ thống)
  const canIssue = SIMPLE_SCHOOL ? !!user?.roles?.some((r) => ["ADMIN", "QUAN_TRI_VIEN_HE_THONG", "ADMIN_TCHC", "CHU_TICH_HD_TRUONG"].includes(r.name)) : isChair;
  const [signerName, setSignerName] = useState("");
  const [periods, setPeriods] = useState<PeriodResponseDto[]>([]);
  const [periodId, setPeriodId] = useState("");
  const [list, setList] = useState<FinalList | null>(null);
  const [decision, setDecision] = useState<SchoolDecision | null>(null);
  const [loading, setLoading] = useState(false);
  const [number, setNumber] = useState("");
  const [signerTitle, setSignerTitle] = useState("HIỆU TRƯỞNG");
  const [busy, setBusy] = useState(false);
  const [confirm, confirmDialog] = useConfirmDialog();

  useEffect(() => {
    evaluationApi.getPeriods().then((ps) => {
      setPeriods(ps);
      const active = ps.find((p) => p.status === "OPEN") ?? ps[0];
      if (active) setPeriodId(active.id);
    }).catch((e) => toast.error(getErrorMessage(e, "Không tải được danh sách đợt.")));
  }, []);

  const load = async (id: string) => {
    setLoading(true);
    try {
      const [d, l] = await Promise.all([evaluationApi.getDecision(id), evaluationApi.getFinalList(id)]);
      setDecision(d); setList(l);
    } catch (e) {
      toast.error(getErrorMessage(e, "Không tải được dữ liệu ban hành."));
    } finally { setLoading(false); }
  };
  useEffect(() => { if (periodId) void load(periodId); }, [periodId]);

  const period = periods.find((p) => p.id === periodId);
  const people = useMemo(() => list?.people ?? [], [list]);
  const cstdcs = people.filter((p) => p.isCstdcs);
  const ldtt = people.filter((p) => p.isLdtt);
  const collectives = (list?.collectives ?? []).filter((c) => c.titleLabel);
  const blockers = [
    list && !list.pool.ready && `Còn hồ sơ chưa ${SIMPLE_SCHOOL ? "duyệt" : "thẩm định"}: ${list.pool.pending.join(", ")}`,
    list && !SIMPLE_SCHOOL && !list.voteFinished && "Chưa xong họp Hội đồng trường (còn vòng đang mở hoặc người bằng phiếu cần bầu lại)",
    list && !list.collectives.length && `Chưa có hồ sơ đơn vị nào được ${SIMPLE_SCHOOL ? "duyệt" : "Thông qua"}`,
  ].filter(Boolean) as string[];

  /** Dữ liệu QĐ: chữ ký chỉ có sau khi ký (dự thảo để trống). */
  const decisionData = (d: SchoolDecision | null) => {
    const t = decisionDay(d?.signDate);
    const num = (rows: unknown[]) => rows.map((r, i) => ({ ...(r as object), stt: String(i + 1) }));
    return {
      academicYear: period?.academicYear ?? d?.academicYear ?? "", decisionNumber: d?.decisionNumber ?? (number || "……/QĐ-ĐHCN"),
      signDay: t.day || "....", signMonth: t.month || "....", signYear: t.year || "20…",
      signerTitle: d?.signerTitle ?? signerTitle, signerName: d?.signerName ?? (SIMPLE_SCHOOL ? signerName : ""), signature: d?.signature ?? "",
      cstdcsCount: String(cstdcs.length), ldttCount: String(ldtt.length), collectiveCount: String(collectives.length),
      cstdcs: num(cstdcs.map((p) => ({ fullName: p.fullName, departmentName: p.departmentName }))),
      ldtt: num(ldtt.map((p) => ({ fullName: p.fullName, departmentName: p.departmentName }))),
      collectives: num(collectives.map((c) => ({ departmentName: c.departmentName, title: c.titleLabel ?? "" }))),
    };
  };
  const minutesData = (d: SchoolDecision | null) => {
    const t = decisionDay(d?.signDate ?? list?.meetingDate);
    const m = list?.meetingDate ? new Date(list.meetingDate) : null;
    return {
      academicYear: period?.academicYear ?? "", signDay: t.day || "....", signMonth: t.month || "....", signYear: t.year || "20…",
      meetingDate: m ? m.toLocaleString("vi-VN") : "", attendeeCount: String(list?.attendeeCount ?? ""),
      ldtt: String(list?.pool.ldtt ?? 0), ceiling: String(list?.pool.ceiling ?? 0), groupA: String(list?.pool.groupA ?? 0), slots: String(list?.pool.slots ?? 0),
      passedCount: String((list?.candidates ?? []).filter((c) => c.passed).length),
      candidates: (list?.candidates ?? []).map((c, i) => ({ stt: String(i + 1), fullName: c.fullName, departmentName: c.departmentName,
        agree: String(c.agree ?? 0), ratio: `${c.ratio ?? 0}%`, result: c.passed ? "Đạt" : c.passed === null ? "Bằng phiếu" : "Không đạt" })),
      signerName: d?.signerName ?? "", signature: d?.signature ?? "",
    };
  };
  const download = async (kind: "qd" | "bb") => {
    try {
      if (kind === "qd") await exportForm("QD_KHEN_THUONG", decisionData(decision), `QD_KhenThuong_${period?.academicYear ?? ""}${decision ? "" : "_du_thao"}.docx`, undefined, { periodId });
      else await exportForm("BIEN_BAN_HD_TRUONG", minutesData(decision), `BienBan_HoiDongTruong_${period?.academicYear ?? ""}.docx`, undefined, { periodId });
    } catch (e) { console.error(e); toast.error("Không xuất được file."); }
  };
  const sign = async () => {
    const ok = await confirm(SIMPLE_SCHOOL ? {
      title: "Ban hành quyết định và kết thúc đợt?",
      description: <>Ghi nhận Quyết định số <strong>{number}</strong> do {signerTitle} <strong>{signerName}</strong> ký. Kết quả các hồ sơ đã duyệt được công bố, ghi vào lịch sử thi đua; đợt kết thúc và không sửa được.</>,
      confirmText: "Ban hành", destructive: false,
    } : {
      title: "Ký và ban hành quyết định?",
      description: <>Chữ ký trong Hồ sơ của bạn sẽ được dùng cho Quyết định số <strong>{number}</strong>, mục IV mọi Mẫu 01/02 và phần Ban Giám hiệu mọi Mẫu 07; kết quả được công bố ngay và không sửa được.</>,
      confirmText: "Ký & ban hành", destructive: false,
    });
    if (!ok) return;
    setBusy(true);
    try {
      setDecision(await evaluationApi.issueDecision({ periodId, decisionNumber: number, signerTitle, signerName: signerName.trim() }));
      toast.success(SIMPLE_SCHOOL ? "Đã ban hành quyết định, đợt đã kết thúc." : "Đã ký và ban hành quyết định.");
      void load(periodId);
    } catch (e) { toast.error(getErrorMessage(e, "Không ban hành được.")); } finally { setBusy(false); }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-16">
      <PageHeader breadcrumbs={[{ label: "Hội đồng cấp Trường" }, { label: "Ban hành quyết định" }]} title={SIMPLE_SCHOOL ? "Ban hành quyết định khen thưởng" : "Chốt danh sách & ban hành quyết định khen thưởng"} />
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="period" className="text-sm font-medium text-slate-700">Đợt đánh giá</label>
        <select id="period" value={periodId} onChange={(e) => setPeriodId(e.target.value)} className="h-9 rounded-md border border-slate-300 px-2 text-sm">
          {periods.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.academicYear})</option>)}
        </select>
      </div>

      {loading || !list ? <PageLoading /> : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {([["LĐTT", ldtt.length], ["CSTĐCS", cstdcs.length], ...(SIMPLE_SCHOOL ? [] : [[`Trần CSTĐCS 20%`, list.pool.ceiling]]), ["Tập thể có danh hiệu", collectives.length]] as [string, number][]).map(([k, v]) => (
              <div key={k} className="rounded-lg border border-slate-200 bg-white p-3"><div className="text-xs text-slate-500">{k}</div><div className="text-2xl font-semibold tabular-nums">{v}</div></div>
            ))}
          </div>

          <Card className="border-slate-200 shadow-xs">
            <CardHeader className="border-b border-slate-100 pb-3"><CardTitle className="flex items-center gap-2 text-base"><FileSignature className="h-4 w-4" />Quyết định</CardTitle></CardHeader>
            <CardContent className="space-y-3 pt-4 text-sm">
              {decision ? (
                <div className="space-y-2">
                  <p className="flex items-center gap-2 text-emerald-700"><CheckCircle2 className="h-4 w-4" />Đã ban hành: Quyết định số <strong>{decision.decisionNumber}</strong> ngày {new Date(decision.signDate).toLocaleDateString("vi-VN")} — {decision.signerTitle} {decision.signerName} ký.</p>
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" variant="outline" onClick={() => void download("qd")}><Download className="h-4 w-4" />Tải Quyết định (đã ký)</Button>
                    {list.candidates.length > 0 && <Button type="button" variant="outline" onClick={() => void download("bb")}><Download className="h-4 w-4" />Tải biên bản họp Hội đồng trường</Button>}
                  </div>
                  <p className="text-xs text-slate-500">Mẫu 01/02 (mục IV) và Mẫu 07 (phần Ban Giám hiệu) có chữ ký khi tải ở trang thẩm định, trang đơn vị và trang cá nhân.</p>
                </div>
              ) : (
                <>
                  {blockers.length > 0 && (
                    <ul className="space-y-1 rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900">
                      {blockers.map((b) => <li key={b} className="flex gap-2"><XCircle className="mt-0.5 h-4 w-4 shrink-0" />{b}</li>)}
                    </ul>
                  )}
                  <div className="flex flex-wrap items-end gap-3">
                    <label className="text-xs text-slate-600">Số quyết định
                      <input value={number} onChange={(e) => setNumber(e.target.value)} placeholder="…/QĐ-ĐHCN" className="mt-1 block h-9 w-56 rounded border border-slate-300 px-2 text-sm" />
                    </label>
                    {SIMPLE_SCHOOL && <label className="text-xs text-slate-600">Họ tên người ký
                      <input value={signerName} onChange={(e) => setSignerName(e.target.value)} className="mt-1 block h-9 w-56 rounded border border-slate-300 px-2 text-sm" />
                    </label>}
                    <label className="text-xs text-slate-600">Chức danh người ký
                      <input value={signerTitle} onChange={(e) => setSignerTitle(e.target.value)} className="mt-1 block h-9 w-56 rounded border border-slate-300 px-2 text-sm" />
                    </label>
                    <Button type="button" variant="outline" onClick={() => void download("qd")}><Download className="h-4 w-4" />Xem dự thảo QĐ</Button>
                    {list.candidates.length > 0 && <Button type="button" variant="outline" onClick={() => void download("bb")}><Download className="h-4 w-4" />Biên bản Hội đồng (dự thảo)</Button>}
                    <Button type="button" className="ml-auto bg-[#21409A] text-white hover:bg-[#1b347d]" disabled={busy || !canIssue || !number.trim() || (SIMPLE_SCHOOL && !signerName.trim()) || blockers.length > 0} onClick={() => void sign()}>
                      <FileSignature className="h-4 w-4" />{SIMPLE_SCHOOL ? "Ban hành" : "Ký & ban hành"}
                    </Button>
                  </div>
                  {!canIssue && <p className="text-xs text-slate-500">{SIMPLE_SCHOOL ? "Chỉ TC-HC ghi nhận ban hành quyết định." : "Chỉ Chủ tịch Hội đồng trường ký ban hành."}</p>}
                </>
              )}
            </CardContent>
          </Card>

          <Card className="border-slate-200 shadow-xs">
            <CardHeader className="border-b border-slate-100 pb-3"><CardTitle className="text-base">Danh sách chốt</CardTitle></CardHeader>
            <CardContent className="space-y-5 pt-4 text-sm">
              <ListTable title={`Chiến sĩ thi đua cơ sở (${cstdcs.length})`} rows={cstdcs.map((p) => [p.fullName, p.departmentName, p.cstdcsGroup === "B" ? "Hội đồng trường bầu thêm" : "Đơn vị đề nghị"])} cols={["Họ và tên", "Đơn vị", "Nguồn"]} />
              <ListTable title={`Lao động tiên tiến (${ldtt.length})`} rows={ldtt.map((p) => [p.fullName, p.departmentName, (p.finalRating && RATING_LABELS[p.finalRating]) || ""])} cols={["Họ và tên", "Đơn vị", "Xếp loại"]} />
              <ListTable title={`Đơn vị (${list.collectives.length})`} rows={list.collectives.map((c) => [c.departmentName, (c.rating && RATING_LABELS[c.rating]) || "—", c.titleLabel ?? "Không"])} cols={["Đơn vị", "Xếp loại", "Danh hiệu tập thể"]} />
            </CardContent>
          </Card>
        </>
      )}
      {confirmDialog}
    </div>
  );
}

function ListTable({ title, cols, rows }: { title: string; cols: string[]; rows: string[][] }) {
  return (
    <section>
      <h3 className="mb-1.5 font-semibold text-primary">{title}</h3>
      {rows.length === 0 ? <p className="text-xs text-slate-500">Không có.</p> : (
        <div className="overflow-x-auto rounded border border-slate-200">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs text-slate-500"><tr><th className="w-12 px-2 py-1.5">STT</th>{cols.map((c) => <th key={c} className="px-2 py-1.5">{c}</th>)}</tr></thead>
            <tbody>{rows.map((r, i) => <tr key={i} className="border-t border-slate-100"><td className="px-2 py-1.5 tabular-nums">{i + 1}</td>{r.map((v, k) => <td key={k} className="px-2 py-1.5">{v}</td>)}</tr>)}</tbody>
          </table>
        </div>
      )}
    </section>
  );
}
