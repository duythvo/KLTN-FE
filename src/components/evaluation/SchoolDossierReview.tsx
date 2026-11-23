import { PageLoading } from "@/components/common/PageLoading";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, CheckCircle2, Download, FileText, Loader2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { ProgressSteps } from "@/components/common/ProgressSteps";
import { Textarea } from "@/components/ui/textarea";
import { evaluationApi, type LeaderComments, type SchoolDecision, type SchoolPeople, type SchoolPersonRow } from "@/features/evaluation/api";
import { exportMau0102, exportMau06, mau0102Values, buildMau06Data, part4From, RATING_LABELS, LEADER_PART_BLANK, type DossierForExport } from "@/features/evaluation/exportDossier";
import type { EmulationDossierResponseDto } from "@/services/evaluation.types";
import { getErrorMessage } from "@/lib/utils";
import { SchoolCollectiveTab } from "@/components/evaluation/SchoolCollectiveTab";

interface Props {
  periodId: string;
  departmentId: string;
  dossierId: string;
  departmentName: string;
  /** Sau khi Thông qua / Trả về: trang cha tải lại bảng tổng hợp và đóng khung. */
  onConcluded: () => void;
  /** Đã chấm tập thể (Mẫu 07 + xếp loại + danh hiệu) — từ tiến độ thẩm định của trang cha. */
  collectiveDone?: boolean;
}

const STEP_KEYS = ["minutes", "people", "collective", "conclude"] as const;

const RATINGS = Object.keys(RATING_LABELS);

/** Mục của Mẫu 01/02 cá nhân kê khai, theo thứ tự trong mẫu gốc. */
const MAU0102_FIELDS: [string, string][] = [
  ["position", "Chức vụ"],
  ["politicalIdeology", "1. Chính trị tư tưởng"],
  ["ethicsLifestyle", "2. Đạo đức, lối sống"],
  ["workStyle", "3. Tác phong, lề lối làm việc"],
  ["disciplineSense", "4. Ý thức tổ chức kỷ luật"],
  ["taskPerformance", "5. Kết quả thực hiện nhiệm vụ"],
  ["serviceAttitude", "6. Thái độ phục vụ nhân dân"],
  ["unitOperationResult", "Kết quả hoạt động của đơn vị (quản lý)"],
  ["leadershipCapacity", "Năng lực lãnh đạo, quản lý"],
  ["solidarityCapacity", "Năng lực tập hợp, đoàn kết"],
  ["strengthsWeaknessesRemedies", "II. Ưu, khuyết điểm và hướng khắc phục"],
  ["selfRating", "Tự xếp loại"],
];
const MAU06_FIELDS: [string, string][] = [
  ["position", "Chức vụ"], ["degree", "Học hàm, học vị"], ["duties", "Chức năng, nhiệm vụ được giao"], ["results", "Thành tích đạt được"],
];

const ratingLabel = (r?: string | null) => (r && RATING_LABELS[r]) || "—";

/**
 * PHASE-15 ① — màn "Hồ sơ khoa" của Nhà trường. Tab 1: tờ trình & biên bản; Tab 2: cá nhân (Mẫu 01/02, Mẫu 6, mục IV hàng loạt).
 * Tab 3 (tập thể) và Tab 4 (kết luận) làm ở bước ①b.
 */
export function SchoolDossierReview({ periodId, departmentId, dossierId, departmentName, onConcluded, collectiveDone }: Props) {
  const [tab, setTab] = useState<(typeof STEP_KEYS)[number]>("minutes");
  const [minutesSeen, setMinutesSeen] = useState(false);
  const [collectiveSaved, setCollectiveSaved] = useState(false);
  const [dossier, setDossier] = useState<EmulationDossierResponseDto | null>(null);
  const [leader, setLeader] = useState<LeaderComments | null>(null);
  const [evals, setEvals] = useState<DossierForExport[]>([]);
  const [people, setPeople] = useState<SchoolPeople | null>(null);
  const [decision, setDecision] = useState<SchoolDecision | null>(null);
  const [loading, setLoading] = useState(true);
  const [openId, setOpenId] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "A" | "B" | "ldtt" | "noIV">("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [comment, setComment] = useState("");
  const [rating, setRating] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    Promise.all([
      evaluationApi.getEmulationDossier(periodId, departmentId),
      evaluationApi.getLeaderComments(periodId, departmentId).catch(() => null),
      evaluationApi.getDepartmentEvaluations(departmentId, periodId).catch(() => []),
      evaluationApi.getSchoolPeople(dossierId),
      evaluationApi.getDecision(periodId).catch(() => null),
    ]).then(([d, l, e, p, dec]) => {
      if (!alive) return;
      setDossier(d); setLeader(l); setEvals(e as DossierForExport[]); setPeople(p); setDecision(dec);
    }).catch((err) => toast.error(getErrorMessage(err, "Không tải được hồ sơ khoa.")))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [periodId, departmentId, dossierId]);

  const rows = people?.rows ?? [];
  const editable = !!people?.editable;
  const shown = useMemo(() => rows.filter((r) =>
    filter === "all" ? true : filter === "A" ? r.cstdcsGroup === "A" : filter === "B" ? r.cstdcsGroup === "B"
      : filter === "ldtt" ? r.ldtt : !r.schoolComment?.trim()), [rows, filter]);
  const done = rows.filter((r) => r.schoolComment?.trim()).length;
  const evalOf = (id: string) => evals.find((e) => (e as { id?: string }).id === id);
  const leaderRow = (id: string) => leader?.rows.find((r) => r.evaluationId === id);
  const open = rows.find((r) => r.evaluationId === openId) ?? null;

  const withDept = (e: DossierForExport) => ({ ...e, departmentName: e.departmentName || departmentName });
  const part3 = (id: string) => {
    const l = leaderRow(id);
    if (l?.leaderSelf) return { ...(l.collectiveOpinion ? { collectiveOpinion: l.collectiveOpinion } : {}), ...LEADER_PART_BLANK };
    const signed = !!dossier?.leaderSignature;
    const [y = "", m = "", d = ""] = (dossier?.proposalDate || "").split("-");
    return {
      ...(l?.collectiveOpinion ? { collectiveOpinion: l.collectiveOpinion } : {}),
      ...(l?.leaderComment?.trim() ? { leaderComment: l.leaderComment } : {}),
      ...(signed ? { leaderSignature: dossier?.leaderSignature ?? "", leaderName: leader?.leaderName ?? "", leaderSignDay: d, leaderSignMonth: m, leaderSignYear: y } : {}),
    };
  };
  const download = async (id: string, kind: "0102" | "06") => {
    const e = evalOf(id);
    if (!e) { toast.error("Không tìm thấy hồ sơ cá nhân."); return; }
    try { if (kind === "0102") await exportMau0102(withDept(e), part3(id), part4From(e as Parameters<typeof part4From>[0], decision)); else await exportMau06(withDept(e)); }
    catch (err) { console.error(err); toast.error("Không xuất được biểu mẫu."); }
  };

  const toggle = (id: string) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const apply = async () => {
    setSaving(true);
    try {
      const next = await evaluationApi.applySchoolReview({
        dossierId, evaluationIds: [...selected], comment: comment.trim() ? comment : null, rating: rating || null, ratingNote: note,
      });
      setPeople(next);
      toast.success(`Đã lưu mục IV cho ${selected.size} người.`);
      setSelected(new Set()); setComment(""); setRating(""); setNote("");
    } catch (err) {
      toast.error(getErrorMessage(err, "Không lưu được."));
    } finally { setSaving(false); }
  };
  const markReviewed = async (r: SchoolPersonRow, v: boolean) => {
    try { setPeople(await evaluationApi.markSchoolReviewed(dossierId, r.evaluationId, v)); }
    catch (err) { toast.error(getErrorMessage(err, "Không lưu được.")); }
  };

  // xếp loại đổi khác mức khoa chốt (với ít nhất 1 người đã chọn) → cần lý do
  const ratingDiffers = !!rating && rows.some((r) => selected.has(r.evaluationId) && r.unitRating !== rating);

  if (loading) return <PageLoading text="Đang tải hồ sơ khoa…" />;

  const files: [string, string | undefined][] = [
    ["Tờ trình đề nghị", dossier?.scannedProposalUrl],
    ["Biên bản họp bình xét", dossier?.scannedMinutesUrl],
    ["Biên bản bình xét cá nhân", dossier?.scannedIndividualMinutesUrl],
    ["Biên bản đánh giá chất lượng", dossier?.scannedQualityMinutesUrl],
    ["Báo cáo thành tích tập thể", dossier?.scannedCollectiveReportUrl],
    ["Danh sách tổng hợp đề nghị", dossier?.scannedSummaryListUrl],
  ];

  // các bước thẩm định một khoa: bước chưa đủ đầu tiên là bước hiện tại
  const peopleDone = rows.length > 0 && done === rows.length && rows.every((r) => r.cstdcsGroup !== "A" || r.schoolReviewed);
  const concluded = !!people?.status && people.status !== "SUBMITTED" && people.status !== "PENDING_COUNCIL_EXCEPTION";
  const doneFlags = [minutesSeen || concluded, peopleDone || concluded, !!collectiveDone || collectiveSaved || concluded, concluded];
  const firstOpen = doneFlags.findIndex((f) => !f);
  const currentStep = firstOpen === -1 ? STEP_KEYS.length : firstOpen;
  const aCount = rows.filter((r) => r.cstdcsGroup === "A").length;
  const steps = [
    { key: "minutes", label: "Tờ trình & biên bản" },
    { key: "people", label: `Cá nhân · mục IV ${done}/${rows.length}${aCount ? ` · CSTĐCS ${rows.filter((r) => r.cstdcsGroup === "A" && r.schoolReviewed).length}/${aCount}` : ""}` },
    { key: "collective", label: "Tập thể (Mẫu 07)" },
    { key: "conclude", label: "Kết luận" },
  ];
  const go = (next: (typeof STEP_KEYS)[number]) => { if (tab === "minutes") setMinutesSeen(true); setTab(next); };
  const nextButton = (to: (typeof STEP_KEYS)[number], label: string) => (
    <div className="flex justify-end border-t border-slate-100 pt-3">
      <Button type="button" className="gap-1.5 bg-[#21409A] text-white hover:bg-[#1b347d]" onClick={() => go(to)}>{label}<ArrowRight className="h-4 w-4" /></Button>
    </div>
  );

  return (
    <Tabs value={tab} onValueChange={(v) => go(v as (typeof STEP_KEYS)[number])} className="space-y-3">
      <ProgressSteps steps={steps} current={currentStep} selected={STEP_KEYS.indexOf(tab)} onSelect={(i) => go(STEP_KEYS[i])}
        className="overflow-x-auto rounded-lg border border-slate-200 bg-white px-2 pb-2 pt-3" />

      {/* ── Tab 1 ── */}
      <TabsContent value="minutes" className="space-y-3">
        <dl className="grid grid-cols-1 gap-x-6 gap-y-2 rounded-lg border border-slate-200 p-3 text-sm sm:grid-cols-2">
          {([
            ["Số tờ trình", dossier?.proposalNumber],
            ["Ngày tờ trình", dossier?.proposalDate],
            ["Ngày họp", dossier?.meetingDate],
            ["Số người dự / vắng", dossier?.attendeeCount != null ? `${dossier.attendeeCount} / ${dossier.absentCount ?? 0}` : undefined],
            ["Chủ trì (Trưởng đơn vị)", dossier?.leaderName || leader?.leaderName],
            ["Thư ký", dossier?.meetingSecretaryName],
            ["Thư ký ký biên bản", dossier?.secretarySigned ? "Đã ký" : "Chưa ký"],
            ["Trưởng đơn vị ký duyệt", dossier?.leaderSignature ? "Đã ký" : "Chưa ký"],
            ["LĐTT / CSTĐCS đề nghị", dossier ? `${dossier.totalEligibleLdtt} / ${dossier.cstdcsNominatedCount} (suất 15%: ${dossier.cstdcsQuota})` : undefined],
            ["Danh hiệu tập thể đề nghị", dossier?.unitTitleProposed],
          ] as [string, string | undefined | null][]).map(([k, v]) => (
            <div key={k} className="flex justify-between gap-3 border-b border-slate-100 pb-1">
              <dt className="text-slate-500">{k}</dt><dd className="text-right font-medium text-slate-900">{v || "—"}</dd>
            </div>
          ))}
        </dl>
        {dossier?.hasExceptionExplanation && (
          <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Giải trình vượt suất: {dossier.exceptionExplanationText || "—"}</p>
        )}
        <div className="space-y-1.5">
          <h4 className="text-sm font-semibold text-primary">File khoa đã nộp</h4>
          {files.map(([label, key]) => (
            <div key={label} className="flex items-center justify-between gap-2 rounded border border-slate-200 px-3 py-2 text-sm">
              <span className="flex items-center gap-2"><FileText className="h-4 w-4 text-slate-400" />{label}</span>
              {key ? (
                <Button type="button" size="sm" variant="outline" className="h-7"
                  onClick={() => evaluationApi.openDossierScan(key).catch(() => toast.error("Không mở được tệp."))}><Download className="h-3.5 w-3.5" />Xem</Button>
              ) : <span className="text-xs text-slate-400">Không có</span>}
            </div>
          ))}
        </div>
        {nextButton("people", "Tiếp: Cá nhân")}
      </TabsContent>

      {/* ── Tab 2 ── */}
      <TabsContent value="people" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap gap-1.5">
            {([["all", "Tất cả"], ["A", "CSTĐCS khoa đề nghị (A)"], ["B", "CSTĐCS trượt suất (B)"], ["ldtt", "LĐTT"], ["noIV", "Chưa có mục IV"]] as const).map(([k, l]) => (
              <Button key={k} type="button" size="sm" variant={filter === k ? "default" : "outline"} className="h-7" onClick={() => setFilter(k)}>{l}</Button>
            ))}
          </div>
          <span className={`font-medium ${done === rows.length && rows.length ? "text-emerald-700" : "text-amber-700"}`}>Mục IV: {done}/{rows.length} người</span>
        </div>

        {editable && (
          <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-slate-700">Mục IV — Nhà trường đánh giá ({selected.size} người đã chọn)</span>
              <Button type="button" size="sm" variant="outline" className="h-7 bg-white" onClick={() => setSelected(new Set(shown.map((r) => r.evaluationId)))}>Chọn cả danh sách đang lọc</Button>
              <Button type="button" size="sm" variant="ghost" className="h-7" onClick={() => setSelected(new Set())}>Bỏ chọn</Button>
            </div>
            <label htmlFor="school-comment" className="block text-xs font-semibold text-slate-700">1. Nhận xét ưu, khuyết điểm</label>
            <Textarea id="school-comment" rows={2} maxLength={2000} value={comment} onChange={(e) => setComment(e.target.value)} className="bg-white text-sm"
              placeholder="Để trống = giữ nhận xét hiện có" />
            <div className="flex flex-wrap items-end gap-2">
              <div>
                <label htmlFor="school-rating" className="block text-xs font-semibold text-slate-700">2. Xếp loại của Nhà trường</label>
                <select id="school-rating" value={rating} onChange={(e) => setRating(e.target.value)} className="h-9 rounded-md border border-slate-300 bg-white px-2 text-sm">
                  <option value="">Giữ nguyên (mặc định theo khoa)</option>
                  {RATINGS.map((r) => <option key={r} value={r}>{RATING_LABELS[r]}</option>)}
                </select>
              </div>
              {ratingDiffers && (
                <div className="min-w-60 flex-1">
                  <label htmlFor="school-note" className="block text-xs font-semibold text-red-700">Lý do xếp loại khác khoa (bắt buộc)</label>
                  <input id="school-note" value={note} onChange={(e) => setNote(e.target.value)} className="h-9 w-full rounded-md border border-slate-300 bg-white px-2 text-sm" />
                </div>
              )}
              <Button type="button" className="ml-auto bg-[#21409A] text-white hover:bg-[#1b347d]"
                disabled={saving || !selected.size || (!comment.trim() && !rating) || (ratingDiffers && !note.trim())} onClick={() => void apply()}>
                Áp dụng cho {selected.size} người
              </Button>
            </div>
          </div>
        )}

        <div className="flex gap-3">
          <div className="min-w-0 flex-1 overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full min-w-[680px] text-sm">
              <thead className="bg-slate-50 text-left text-xs text-slate-500">
                <tr>
                  {editable && <th className="w-8 px-2 py-2"><span className="sr-only">Chọn</span></th>}
                  <th className="px-2 py-2">Họ tên</th><th className="px-2 py-2">Xếp loại khoa</th><th className="px-2 py-2">Danh hiệu</th>
                  <th className="px-2 py-2">Tiêu chuẩn</th><th className="px-2 py-2">Mục IV</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => {
                  const check = r.cstdcsGroup ? r.cstdcsCheck : r.ldttCheck;
                  return (
                    <tr key={r.evaluationId} onClick={() => setOpenId(r.evaluationId)}
                      className={`cursor-pointer border-t border-slate-100 align-top hover:bg-slate-50 ${openId === r.evaluationId ? "bg-blue-50/70" : ""}`}>
                      {editable && (
                        <td className="px-2 py-2" onClick={(e) => e.stopPropagation()}>
                          <input type="checkbox" aria-label={`Chọn ${r.fullName}`} className="h-4 w-4 accent-[#21409A]" checked={selected.has(r.evaluationId)} onChange={() => toggle(r.evaluationId)} />
                        </td>
                      )}
                      <td className="px-2 py-2 font-medium text-slate-900">{r.fullName}<div className="text-xs font-normal text-slate-500">{r.personalId}</div></td>
                      <td className="px-2 py-2 text-slate-700">{ratingLabel(r.unitRating)}</td>
                      <td className="px-2 py-2">
                        {r.cstdcsGroup === "A" && <span className="rounded bg-amber-100 px-1 text-xs text-amber-800">CSTĐCS (A)</span>}
                        {r.cstdcsGroup === "B" && <span className="rounded bg-violet-100 px-1 text-xs text-violet-800">CSTĐCS trượt suất (B){r.unitVoteRatio != null && ` · ${r.unitVoteRatio}%`}</span>}
                        {!r.cstdcsGroup && r.ldtt && <span className="rounded bg-emerald-100 px-1 text-xs text-emerald-800">LĐTT</span>}
                        {!r.cstdcsGroup && !r.ldtt && <span className="text-xs text-slate-400">—</span>}
                      </td>
                      <td className="px-2 py-2">
                        {check.eligible ? <CheckCircle2 aria-label="Đạt" className="h-4 w-4 text-emerald-600" />
                          : <span className="flex items-center gap-1 text-xs text-red-700"><XCircle className="h-4 w-4 shrink-0" />Không đạt</span>}
                        {r.cstdcsGroup === "A" && !r.schoolReviewed && <div className="text-xs text-amber-700">chưa xem hồ sơ</div>}
                      </td>
                      <td className="max-w-56 px-2 py-2 text-xs">
                        {r.schoolComment?.trim() ? <span className="line-clamp-2 text-slate-700">{r.schoolComment}</span> : <span className="text-red-700">Chưa có</span>}
                        {r.schoolRating && r.schoolRating !== r.unitRating && <div className="text-amber-700">Trường: {ratingLabel(r.schoolRating)}</div>}
                      </td>
                    </tr>
                  );
                })}
                {!shown.length && <tr><td colSpan={6} className="px-2 py-4 text-center text-slate-500">Không có ai.</td></tr>}
              </tbody>
            </table>
          </div>

          {open && (
            <PersonPanel row={open} evaluation={evalOf(open.evaluationId)} leaderComment={leaderRow(open.evaluationId)?.leaderComment}
              collectiveOpinion={leaderRow(open.evaluationId)?.collectiveOpinion} editable={editable}
              onClose={() => setOpenId(null)} onDownload={(k) => void download(open.evaluationId, k)} onReviewed={(v) => void markReviewed(open, v)} />
          )}
        </div>
        {nextButton("collective", "Tiếp: Tập thể")}
      </TabsContent>

      <TabsContent value="collective" className="space-y-3">
        <SchoolCollectiveTab dossierId={dossierId} periodId={periodId} departmentId={departmentId} onSaved={() => setCollectiveSaved(true)} />
        {nextButton("conclude", "Tiếp: Kết luận")}
      </TabsContent>

      <TabsContent value="conclude">
        <ConcludeTab dossierId={dossierId} editable={editable} status={people?.status} onDone={onConcluded} />
      </TabsContent>
    </Tabs>
  );
}

/** Tab 4: việc còn thiếu → Thông qua; hoặc Trả về cả khoa (lý do bắt buộc). */
function ConcludeTab({ dossierId, editable, status, onDone }: { dossierId: string; editable: boolean; status?: string; onDone: () => void }) {
  const [missing, setMissing] = useState<string[] | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const load = () => { setMissing(null); evaluationApi.getSchoolMissing(dossierId).then(setMissing).catch((e) => toast.error(getErrorMessage(e, "Không kiểm tra được."))); };
  useEffect(load, [dossierId]); // eslint-disable-line react-hooks/exhaustive-deps
  const act = async (approve: boolean) => {
    setBusy(true);
    try {
      await evaluationApi.concludeSchoolReview(dossierId, approve, reason);
      toast.success(approve ? "Đã thông qua hồ sơ khoa." : "Đã trả hồ sơ về đơn vị.");
      onDone();
    } catch (e) { toast.error(getErrorMessage(e, "Không thực hiện được.")); } finally { setBusy(false); }
  };
  if (!editable) return <p className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">Hồ sơ không ở trạng thái chờ thẩm định ({status}).</p>;
  return (
    <div className="space-y-3">
      <section className="rounded-lg border border-slate-200 p-3">
        <div className="mb-2 flex items-center justify-between">
          <h4 className="text-sm font-semibold text-primary">Điều kiện Thông qua</h4>
          <Button type="button" size="sm" variant="outline" className="h-7" onClick={load}>Kiểm tra lại</Button>
        </div>
        {missing === null ? <p className="flex items-center gap-2 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" />Đang kiểm tra…</p>
          : missing.length === 0 ? <p className="flex items-center gap-2 text-sm text-emerald-700"><CheckCircle2 className="h-4 w-4" />Đủ điều kiện Thông qua.</p>
          : <ul className="space-y-1 text-sm text-red-700">{missing.map((m) => <li key={m} className="flex gap-2"><XCircle className="mt-0.5 h-4 w-4 shrink-0" />{m}</li>)}</ul>}
      </section>
      <div className="flex justify-end">
        <Button type="button" className="bg-emerald-600 text-white hover:bg-emerald-700" disabled={busy || !missing || missing.length > 0} onClick={() => void act(true)}>
          <CheckCircle2 className="h-4 w-4" />Thông qua hồ sơ khoa
        </Button>
      </div>
      <section className="space-y-2 rounded-lg border border-red-200 bg-red-50/50 p-3">
        <label htmlFor="return-reason" className="block text-sm font-semibold text-red-800">Trả về cả khoa</label>
        <Textarea id="return-reason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} className="bg-white text-sm"
          placeholder="Lý do (bắt buộc) — ghi rõ tên người và nội dung cần sửa" />
        {missing && missing.some((m) => m.startsWith("Không đạt")) && (
          <Button type="button" size="sm" variant="outline" className="h-7 bg-white" onClick={() => setReason(missing.filter((m) => m.startsWith("Không đạt")).join("\n"))}>Điền sẵn người không đạt</Button>
        )}
        <div className="flex justify-end">
          <Button type="button" variant="destructive" disabled={busy || !reason.trim()} onClick={() => void act(false)}><XCircle className="h-4 w-4" />Trả về đơn vị</Button>
        </div>
      </section>
    </div>
  );
}

function PersonPanel({ row, evaluation, leaderComment, collectiveOpinion, editable, onClose, onDownload, onReviewed }: {
  row: SchoolPersonRow; evaluation?: DossierForExport; leaderComment?: string | null; collectiveOpinion?: string; editable: boolean;
  onClose: () => void; onDownload: (k: "0102" | "06") => void; onReviewed: (v: boolean) => void;
}) {
  const v = evaluation ? (mau0102Values(evaluation) as Record<string, string>) : {};
  const m6 = evaluation && row.hasMau06 ? (buildMau06Data(evaluation) as unknown as Record<string, unknown>) : null;
  const check = row.cstdcsGroup ? row.cstdcsCheck : row.ldttCheck;
  return (
    <aside aria-label={`Hồ sơ ${row.fullName}`} className="max-h-[60vh] w-[380px] shrink-0 space-y-3 overflow-y-auto rounded-lg border border-slate-200 p-3 text-sm">
      <div className="flex items-start justify-between gap-2">
        <div><div className="font-semibold text-slate-900">{row.fullName}</div><div className="text-xs text-slate-500">{row.personalId}</div></div>
        <Button type="button" size="sm" variant="ghost" className="h-7" onClick={onClose}>Đóng</Button>
      </div>

      <section>
        <h5 className="mb-1 text-xs font-semibold uppercase text-slate-500">Kiểm tra tiêu chuẩn {row.cstdcsGroup ? "CSTĐCS" : "LĐTT"}</h5>
        {check.eligible ? <p className="text-emerald-700">Đạt đủ tiêu chuẩn.</p>
          : <ul className="list-disc pl-4 text-red-700">{check.reasons.map((x) => <li key={x}>{x}</li>)}</ul>}
      </section>

      {(row.cstdcsGroup === "A") && editable && (
        <label className="flex items-center gap-2 rounded border border-amber-200 bg-amber-50 p-2 text-sm">
          <input type="checkbox" className="h-4 w-4 accent-[#21409A]" checked={row.schoolReviewed} onChange={(e) => onReviewed(e.target.checked)} />
          Đã xem hồ sơ (Mẫu 01/02 và Mẫu 6)
        </label>
      )}

      <section className="space-y-1.5">
        <div className="flex items-center justify-between">
          <h5 className="text-xs font-semibold uppercase text-slate-500">Mẫu {row.formType?.startsWith("MAU_02") || row.formType === "MAU_06_NGUOI_LAO_DONG" ? "02" : "01"} — cá nhân kê khai</h5>
          <Button type="button" size="sm" variant="outline" className="h-7" onClick={() => onDownload("0102")}><Download className="h-3.5 w-3.5" />Word</Button>
        </div>
        {MAU0102_FIELDS.filter(([k]) => v[k]).map(([k, l]) => (
          <div key={k}><div className="text-xs text-slate-500">{l}</div><p className="whitespace-pre-line text-slate-800">{v[k]}</p></div>
        ))}
        <div><div className="text-xs text-slate-500">III.1 Ý kiến tập thể</div><p className="text-slate-800">{collectiveOpinion || "—"}</p></div>
        <div><div className="text-xs text-slate-500">III.2 Nhận xét của lãnh đạo</div><p className="text-slate-800">{leaderComment || "—"}</p></div>
      </section>

      {m6 && (
        <section className="space-y-1.5">
          <div className="flex items-center justify-between">
            <h5 className="text-xs font-semibold uppercase text-slate-500">Mẫu 6 — báo cáo thành tích</h5>
            <Button type="button" size="sm" variant="outline" className="h-7" onClick={() => onDownload("06")}><Download className="h-3.5 w-3.5" />Word</Button>
          </div>
          {MAU06_FIELDS.filter(([k]) => m6[k]).map(([k, l]) => (
            <div key={k}><div className="text-xs text-slate-500">{l}</div><p className="whitespace-pre-line text-slate-800">{String(m6[k])}</p></div>
          ))}
          {Array.isArray(m6.initiatives) && (m6.initiatives as { name: string; decision: string }[]).map((i) => (
            <div key={i.name} className="rounded bg-slate-50 p-1.5 text-xs"><strong>Sáng kiến:</strong> {i.name}{i.decision && ` — QĐ ${i.decision}`}</div>
          ))}
        </section>
      )}
      {row.cstdcsGroup && !row.hasMau06 && <p className="text-xs text-red-700">Chưa có Mẫu 6.</p>}

      {(row.schoolComment || row.schoolRating) && (
        <section>
          <h5 className="mb-1 text-xs font-semibold uppercase text-slate-500">Mục IV — Nhà trường</h5>
          <p className="text-slate-800">{row.schoolComment || "—"}</p>
          <p className="text-xs text-slate-600">Xếp loại: {ratingLabel(row.schoolRating ?? row.unitRating)}{row.schoolRatingNote && ` (${row.schoolRatingNote})`}</p>
        </section>
      )}
    </aside>
  );
}
