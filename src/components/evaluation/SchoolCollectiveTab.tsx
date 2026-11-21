import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { evaluationApi, type SchoolCollective } from "@/features/evaluation/api";
import { RATING_LABELS } from "@/features/evaluation/exportDossier";
import { UNIT_TITLE_LABEL } from "@/features/evaluation/exportUnitDossier";
import { MAU07_I, MAU07_II1, MAU07_II2, mau07Totals, mau07Valid, parseMau07, type Mau07Input } from "@/features/evaluation/mau07";
import { getErrorMessage } from "@/lib/utils";

const TITLES: [string, string][] = [["TITLE_LDXS_TT", UNIT_TITLE_LABEL.TITLE_LDXS_TT], ["TITLE_LDTT_TT", UNIT_TITLE_LABEL.TITLE_LDTT_TT], ["NONE", "Không công nhận / không đề nghị"]];
/** Mục báo cáo thành tích tập thể (Mẫu 4/5) theo thứ tự trong mẫu. */
const REPORT: [string, string][] = [
  ["organizationOverview", "I.1 Đặc điểm, tình hình"], ["functionsAndTasks", "I.2 Chức năng, nhiệm vụ"],
  ["tasksResult", "II.1 Kết quả thực hiện nhiệm vụ"], ["measuresAndCauses", "II.2 Biện pháp, nguyên nhân đạt được"],
  ["partyPolicyCompliance", "II.3 Chấp hành chủ trương, chính sách"], ["partyAndUnionActivities", "II.4 Hoạt động Đảng, đoàn thể"],
];

type Notes = Record<string, string>;
const parseNotes = (json?: string | null): Notes => { try { return JSON.parse(json || "{}").notes ?? {}; } catch { return {}; } };
const toJson = (x: Mau07Input, notes: Notes) => {
  const n = (v: string) => (v.trim() === "" ? null : Number(v));
  const o: Record<string, unknown> = { ii2Level: x.ii2Level || null, ii3Count: n(x.ii3Count), notes };
  x.i.forEach((v, k) => { o[`i${k + 1}`] = n(v); });
  return JSON.stringify(o);
};

/** PHASE-15 ①b — Tab Tập thể: Mẫu 4/5 (đọc), Mẫu 07 Nhà trường chấm lại + ghi chú, xếp loại đơn vị, danh hiệu tập thể. */
export function SchoolCollectiveTab({ dossierId, periodId, departmentId, onSaved }: { dossierId: string; periodId: string; departmentId: string; onSaved: () => void }) {
  const [data, setData] = useState<SchoolCollective | null>(null);
  const [ii1, setIi1] = useState<{ level?: string | null; score?: number | null }>({});
  const [school, setSchool] = useState<Mau07Input>(parseMau07(null));
  const [notes, setNotes] = useState<Notes>({});
  const [rating, setRating] = useState("");
  const [ratingNote, setRatingNote] = useState("");
  const [title, setTitle] = useState("");
  const [titleNote, setTitleNote] = useState("");
  const [saving, setSaving] = useState(false);

  const fill = (c: SchoolCollective) => {
    setData(c);
    // chưa chấm: mặc định = điểm khoa
    setSchool(parseMau07(c.schoolCriteriaJson ?? c.unitCriteriaJson));
    setNotes(parseNotes(c.schoolCriteriaJson));
    setRating(c.schoolRating ?? c.proposedRating ?? "");
    setRatingNote(c.schoolRatingNote ?? "");
    setTitle(c.schoolTitle ?? c.unitTitleProposed ?? "NONE");
    setTitleNote(c.schoolTitleNote ?? "");
  };
  useEffect(() => {
    evaluationApi.getSchoolCollective(dossierId).then(fill).catch((e) => toast.error(getErrorMessage(e, "Không tải được phiếu đơn vị.")));
    evaluationApi.getUnitPrecheckSummary(periodId, departmentId)
      .then((p) => setIi1({ level: p.criteriaII1Level, score: p.criteriaII1Score })).catch(() => undefined);
  }, [dossierId, periodId, departmentId]);

  if (!data) return <p role="status" className="flex items-center gap-2 py-6 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" />Đang tải…</p>;

  const unit = parseMau07(data.unitCriteriaJson);
  const tu = mau07Totals(unit, ii1.score);
  const ts = mau07Totals(school, ii1.score);
  const editable = data.editable;
  const report = (() => { try { return JSON.parse(data.collectiveReportJson || "{}") as Record<string, string>; } catch { return {}; } })();
  const ratingDiffers = !!rating && rating !== data.proposedRating;
  const titleDiffers = title !== data.unitTitleProposed;
  const canSave = editable && mau07Valid(school) && !!rating && (!ratingDiffers || !!ratingNote.trim()) && (!titleDiffers || !!titleNote.trim());

  const setI = (k: number, v: string) => setSchool((s) => ({ ...s, i: s.i.map((x, j) => (j === k ? v : x)) }));
  const note = (key: string) => (
    <input aria-label={`Ghi chú ${key}`} disabled={!editable} value={notes[key] ?? ""} onChange={(e) => setNotes((n) => ({ ...n, [key]: e.target.value }))}
      className="h-8 w-full rounded border border-slate-300 px-1.5 text-xs disabled:bg-slate-50" />
  );
  const save = async () => {
    setSaving(true);
    try {
      fill(await evaluationApi.saveSchoolCollective({ dossierId, schoolCriteriaJson: toJson(school, notes), rating, ratingNote, title, titleNote }));
      toast.success("Đã lưu đánh giá đơn vị của Nhà trường.");
      onSaved();
    } catch (e) { toast.error(getErrorMessage(e, "Không lưu được.")); } finally { setSaving(false); }
  };

  const cell = "border border-slate-200 px-2 py-1.5";
  return (
    <div className="space-y-4">
      {data.unitTitleProposed !== "NONE" && (
        <section className="space-y-2 rounded-lg border border-slate-200 p-3">
          <h4 className="text-sm font-semibold text-slate-800">Báo cáo thành tích tập thể ({data.unitTitleProposed === "TITLE_LDXS_TT" ? "Mẫu 5" : "Mẫu 4"})</h4>
          {REPORT.map(([k, l]) => (
            <div key={k}><div className="text-xs text-slate-500">{l}</div><p className="whitespace-pre-line text-sm text-slate-800">{report[k] || "—"}</p></div>
          ))}
        </section>
      )}

      <section className="space-y-2">
        <h4 className="text-sm font-semibold text-slate-800">Mẫu 07 — Phiếu đánh giá, xếp loại chất lượng đơn vị</h4>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-sm">
            <thead className="bg-slate-50 text-xs text-slate-600">
              <tr><th className={cell}>Nội dung</th><th className={cell}>Tối đa</th><th className={cell}>Đơn vị đánh giá</th><th className={cell}>Ban Giám hiệu đánh giá</th><th className={`${cell} w-48`}>Ghi chú</th></tr>
            </thead>
            <tbody>
              <tr className="bg-slate-50 font-semibold"><td className={cell} colSpan={5}>Tiêu chí I — Tiêu chí chung (100)</td></tr>
              {MAU07_I.map((t, k) => (
                <tr key={k}>
                  <td className={cell}>I.{k + 1} {t}</td><td className={`${cell} text-center`}>20</td><td className={`${cell} text-center`}>{unit.i[k] || "—"}</td>
                  <td className={cell}><input aria-label={`Điểm Nhà trường I.${k + 1}`} type="number" min={0} max={20} disabled={!editable} value={school.i[k]} onChange={(e) => setI(k, e.target.value)}
                    className="h-8 w-16 rounded border border-slate-300 px-1.5 text-center disabled:bg-slate-50" /></td>
                  <td className={cell}>{note(`i${k + 1}`)}</td>
                </tr>
              ))}
              <tr className="font-semibold"><td className={cell}>Tổng tiêu chí I</td><td className={`${cell} text-center`}>100</td><td className={`${cell} text-center`}>{tu.totalI ?? "—"}</td><td className={`${cell} text-center`}>{ts.totalI ?? "—"}</td><td className={cell} /></tr>

              <tr className="bg-slate-50 font-semibold"><td className={cell} colSpan={5}>Tiêu chí II — Kết quả thực hiện nhiệm vụ (100)</td></tr>
              <tr>
                <td className={cell}>II.1 Kết quả đánh giá viên chức, người lao động (hệ thống tính){ii1.level && ` — mức ${ii1.level}: ${MAU07_II1.find((l) => l.level === ii1.level)?.text ?? ""}`}</td>
                <td className={`${cell} text-center`}>60</td><td className={`${cell} text-center`}>{ii1.score ?? "—"}</td><td className={`${cell} text-center`}>{ii1.score ?? "—"}</td><td className={cell}>{note("ii1")}</td>
              </tr>
              <tr>
                <td className={cell}>II.2 Mức hoàn thành chỉ tiêu, nhiệm vụ</td><td className={`${cell} text-center`}>30</td>
                <td className={`${cell} text-center`}>{unit.ii2Level ? `${unit.ii2Level} (${tu.ii2})` : "—"}</td>
                <td className={cell}>
                  <select aria-label="Mức II.2 của Nhà trường" disabled={!editable} value={school.ii2Level} onChange={(e) => setSchool((s) => ({ ...s, ii2Level: e.target.value }))}
                    className="h-8 max-w-56 rounded border border-slate-300 px-1 text-xs disabled:bg-slate-50">
                    <option value="">Chọn mức</option>
                    {MAU07_II2.map((l) => <option key={l.level} value={l.level}>{l.level} ({l.score}) {l.text}</option>)}
                  </select>
                </td>
                <td className={cell}>{note("ii2")}</td>
              </tr>
              <tr>
                <td className={cell}>II.3 Nhiệm vụ đột xuất hoàn thành (01 nhiệm vụ = 2 điểm, tối đa 5)</td><td className={`${cell} text-center`}>10</td>
                <td className={`${cell} text-center`}>{unit.ii3Count ? `${unit.ii3Count} (${tu.ii3})` : "—"}</td>
                <td className={cell}><input aria-label="Số nhiệm vụ II.3 của Nhà trường" type="number" min={0} max={5} disabled={!editable} value={school.ii3Count}
                  onChange={(e) => setSchool((s) => ({ ...s, ii3Count: e.target.value }))} className="h-8 w-16 rounded border border-slate-300 px-1.5 text-center disabled:bg-slate-50" />
                  {ts.ii3 != null && <span className="ml-1 text-xs text-slate-500">= {ts.ii3} điểm</span>}</td>
                <td className={cell}>{note("ii3")}</td>
              </tr>
              <tr className="font-semibold"><td className={cell}>Tổng tiêu chí II</td><td className={`${cell} text-center`}>100</td><td className={`${cell} text-center`}>{tu.totalII ?? "—"}</td><td className={`${cell} text-center`}>{ts.totalII ?? "—"}</td><td className={cell} /></tr>
            </tbody>
          </table>
        </div>
        {!mau07Valid(school) && editable && <p className="text-xs text-red-700">Điểm Nhà trường: I.1–I.5 từ 0 đến 20, chọn mức II.2, II.3 từ 0 đến 5.</p>}
      </section>

      <section className="grid gap-3 rounded-lg border border-slate-200 p-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="unit-rating" className="block text-sm font-semibold text-slate-800">Kết quả xếp loại của Nhà trường</label>
          <p className="text-xs text-slate-500">Đơn vị tự đánh giá: <strong>{(data.proposedRating && RATING_LABELS[data.proposedRating]) || "—"}</strong>
            {data.ratingCap && <> · Mức tối đa theo kỷ luật: {RATING_LABELS[data.ratingCap]}{data.capReason && ` (${data.capReason})`}</>}</p>
          <select id="unit-rating" disabled={!editable} value={rating} onChange={(e) => setRating(e.target.value)} className="h-9 w-full rounded-md border border-slate-300 px-2 text-sm disabled:bg-slate-50">
            <option value="">Chọn xếp loại</option>
            {Object.entries(RATING_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          {ratingDiffers && <Textarea aria-label="Lý do xếp loại khác đơn vị" rows={2} disabled={!editable} placeholder="Lý do xếp loại khác đơn vị (bắt buộc)" value={ratingNote} onChange={(e) => setRatingNote(e.target.value)} className="text-sm" />}
        </div>
        <div className="space-y-1.5">
          <label htmlFor="unit-title" className="block text-sm font-semibold text-slate-800">Danh hiệu tập thể</label>
          <p className="text-xs text-slate-500">Đơn vị đề nghị: <strong>{UNIT_TITLE_LABEL[data.unitTitleProposed] || "Không đề nghị"}</strong></p>
          <select id="unit-title" disabled={!editable} value={title} onChange={(e) => setTitle(e.target.value)} className="h-9 w-full rounded-md border border-slate-300 px-2 text-sm disabled:bg-slate-50">
            {TITLES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          {titleDiffers && <Textarea aria-label="Lý do danh hiệu khác đề nghị" rows={2} disabled={!editable} placeholder="Lý do khác đề nghị của đơn vị (bắt buộc)" value={titleNote} onChange={(e) => setTitleNote(e.target.value)} className="text-sm" />}
        </div>
      </section>

      {editable && (
        <div className="flex justify-end">
          <Button type="button" className="bg-[#21409A] text-white hover:bg-[#1a347d]" disabled={saving || !canSave} onClick={() => void save()}>Lưu đánh giá đơn vị</Button>
        </div>
      )}
    </div>
  );
}
