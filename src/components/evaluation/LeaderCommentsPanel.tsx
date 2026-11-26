import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { MarkerTemplateForm } from "@/features/formTemplates/components/MarkerTemplateForm";
import { formTemplateApi } from "@/features/evaluation/formTemplates";
import { unitFormIssues } from "@/features/evaluation/unitTemplateForm";
import { CheckCircle2, Download, Lock, PencilLine } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Pagination } from "@/components/common/Pagination";
import { evaluationApi, type LeaderCommentRow, type LeaderComments } from "@/features/evaluation/api";
import { RATING_LABELS } from "@/features/evaluation/exportDossier";
import { getErrorMessage } from "@/lib/utils";

interface Props {
  periodId: string;
  departmentId: string;
  data: LeaderComments | null;
  /** Trưởng khoa (người nhận xét và ký) và hồ sơ chưa nộp. */
  canEdit: boolean;
  onSaved: (next: LeaderComments) => void;
  /** Tải Mẫu 01/02 đầy đủ (kèm phần III) của một người. */
  onDownload: (row: LeaderCommentRow) => void;
}

const PAGE_SIZE = 10;

const SAMPLES = [
  "Thống nhất với ý kiến của tập thể đơn vị.",
  "Hoàn thành tốt nhiệm vụ được giao, có tinh thần trách nhiệm, đoàn kết với đồng nghiệp.",
  "Cần khắc phục những hạn chế đã nêu để hoàn thành tốt hơn nhiệm vụ trong năm học tới.",
];

/**
 * Nhận xét của lãnh đạo trực tiếp (Mẫu 01/02 mục III.2) — mở sau khi họp xong (đã đóng vòng bầu CSTĐCS).
 * Ô nhập sinh theo mẫu Mẫu 01 của đợt (ô nhận xét + biến mới của lãnh đạo; nhãn / bắt buộc theo mẫu); chưa có mẫu thì ô nhận xét cố định.
 * Viết một nhận xét → chọn người → "Áp dụng cho N người"; người có nhận xét khác thì chọn riêng và áp dụng nội dung khác.
 */
export function LeaderCommentsPanel({ periodId, departmentId, data, canEdit, onSaved, onDownload }: Props) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [text, setText] = useState("");
  const [extras, setExtras] = useState<Record<string, unknown>>({});
  // đặt lại form khi chọn câu mẫu / "Nhận xét riêng"
  const [formKey, setFormKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const leaderQuery = useQuery({
    queryKey: ["ees-leader-fields", "MAU_01", periodId],
    queryFn: () => formTemplateApi.leaderFields("MAU_01", periodId),
    enabled: !!periodId,
    staleTime: 5 * 60_000,
  });
  const leaderFields = leaderQuery.data ?? [];
  const commentField = leaderFields.find((f) => f.bind === "leaderComment")?.field.name;
  const formValues: Record<string, unknown> = { ...extras, ...(commentField ? { [commentField]: text } : {}) };
  const formIssues = leaderFields.length ? unitFormIssues(leaderFields.map((f) => f.field), formValues) : (text.trim() ? [] : ["Nhập nội dung nhận xét."]);
  const setComment = (t: string) => { setText(t); setFormKey((k) => k + 1); };
  const rows = useMemo(() => (data?.rows ?? []).filter((r) => !r.leaderSelf), [data]);
  const done = rows.filter((r) => r.leaderComment?.trim()).length;
  const locked = !data?.meetingFinished;
  const editable = canEdit && !locked && !!data?.editable;

  // lọc + tìm + phân trang (10 người / trang); người đã chọn giữ nguyên khi chuyển trang
  const [filter, setFilter] = useState<"ALL" | "MISSING">("ALL");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const visible = rows.filter((r) => (filter === "ALL" || !r.leaderComment?.trim())
    && (!q.trim() || r.fullName.toLowerCase().includes(q.trim().toLowerCase())));
  const totalPages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const pageRows = visible.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);
  const pageAllSelected = pageRows.length > 0 && pageRows.every((r) => selected.has(r.evaluationId));
  const allVisibleSelected = visible.length > 0 && visible.every((r) => selected.has(r.evaluationId));

  const choose = (ids: string[]) => setSelected(new Set(ids));
  const toggle = (id: string) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const apply = async () => {
    setSaving(true);
    try {
      const next = await evaluationApi.applyLeaderComment({ periodId, departmentId, evaluationIds: [...selected], comment: text,
        extraValues: leaderFields.length ? extras : undefined });
      onSaved(next);
      toast.success(`Đã áp dụng nhận xét cho ${selected.size} người.`);
      setSelected(new Set());
    } catch (e) {
      toast.error(getErrorMessage(e, "Không lưu được nhận xét."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="border-slate-200 shadow-xs">
      <CardHeader className="flex flex-col gap-1 border-b border-slate-200 pb-3 sm:flex-row sm:items-center sm:justify-between">
        <CardTitle className="text-base font-semibold">Nhận xét của lãnh đạo trực tiếp (Mẫu 01/02 — mục III)</CardTitle>
        <span className={`text-sm font-medium ${done === rows.length && rows.length ? "text-emerald-700" : "text-amber-700"}`}>
          Đã nhận xét {done}/{rows.length} người
        </span>
      </CardHeader>
      <CardContent className="space-y-3 pt-4">
        {locked && (
          <p role="status" className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
            <Lock className="h-4 w-4 shrink-0" />Mở sau khi họp xong (đã đóng vòng bầu CSTĐCS). Sau khi họp xong, kết quả họp được chốt và không đổi được nữa.
          </p>
        )}
        {!locked && !canEdit && (
          <p role="status" className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">Chỉ Trưởng khoa nhận xét (và ký khi nộp hồ sơ).</p>
        )}

        {editable && (
          <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-medium text-slate-700">Chọn nhanh:</span>
              <Button type="button" size="sm" variant="outline" className="h-7 bg-white" onClick={() => choose(pageRows.map((r) => r.evaluationId))}>Trang này</Button>
              <Button type="button" size="sm" variant="outline" className="h-7 bg-white" onClick={() => choose(rows.map((r) => r.evaluationId))}>Tất cả {rows.length} người</Button>
              <Button type="button" size="sm" variant="outline" className="h-7 bg-white" onClick={() => choose(rows.filter((r) => !r.leaderComment?.trim()).map((r) => r.evaluationId))}>Chưa có nhận xét</Button>
              <Button type="button" size="sm" variant="ghost" className="h-7" onClick={() => choose([])}>Bỏ chọn</Button>
            </div>
            {leaderFields.length > 0 ? (
              <MarkerTemplateForm sectioned key={`leader-${formKey}-${leaderFields.map((f) => f.field.name).join(",")}`} fields={leaderFields.map((f) => f.field)}
                initialValues={formValues as never}
                onChange={(v) => {
                  const next = v as Record<string, unknown>;
                  if (commentField) setText(next[commentField] == null ? "" : String(next[commentField]));
                  setExtras(Object.fromEntries(Object.entries(next).filter(([k]) => k !== commentField)));
                }}
                onSubmit={async () => { toast.success("Nhận xét hợp lệ."); }} submitLabel="Kiểm tra nhận xét" />
            ) : (
              <>
                <label htmlFor="leader-comment" className="block text-xs font-semibold text-slate-700">Nội dung nhận xét</label>
                <Textarea id="leader-comment" rows={3} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} className="bg-white text-sm"
                  placeholder="Viết nhận xét rồi chọn những người áp dụng" />
              </>
            )}
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-slate-500">Câu mẫu:</span>
              {SAMPLES.map((s) => (
                <button key={s} type="button" onClick={() => setComment(s)} className="rounded border border-slate-200 bg-white px-2 py-0.5 text-left text-slate-700 hover:border-[#21409A]">
                  {s.length > 40 ? s.slice(0, 40) + "…" : s}
                </button>
              ))}
            </div>
            <div className="flex justify-end">
              <Button type="button" className="bg-[#21409A] text-white hover:bg-[#1b347d]" disabled={saving || formIssues.length > 0 || !selected.size} onClick={() => void apply()}>
                Áp dụng cho {selected.size} người đã chọn
              </Button>
            </div>
          </div>
        )}

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-1.5" role="group" aria-label="Lọc danh sách">
            {([["ALL", "Tất cả", rows.length], ["MISSING", "Chưa có nhận xét", rows.length - done]] as const).map(([k, label, n]) => (
              <Button key={k} type="button" size="sm" variant={filter === k ? "default" : "outline"} aria-pressed={filter === k}
                className={filter === k ? "bg-[#21409A] text-white hover:bg-[#1b347d]" : "text-slate-700"} onClick={() => { setFilter(k); setPage(0); }}>
                {label} <span className="tabular-nums opacity-80">{n}</span>
              </Button>
            ))}
          </div>
          <Input type="search" aria-label="Tìm theo tên" placeholder="Tìm theo tên…" className="h-9 w-full bg-white sm:w-60" value={q}
            onChange={(e) => { setQ(e.target.value); setPage(0); }} />
        </div>
        {editable && selected.size > 0 && (
          <div role="status" className="flex flex-wrap items-center gap-2 rounded-lg bg-blue-50 px-3 py-2 text-sm text-[#21409A]">
            Đã chọn <strong>{selected.size}</strong> người (trên mọi trang).
            {pageAllSelected && !allVisibleSelected && visible.length > pageRows.length && (
              <button type="button" className="font-medium underline-offset-4 hover:underline" onClick={() => choose([...new Set([...selected, ...visible.map((r) => r.evaluationId)])])}>
                Chọn tất cả {visible.length} người{filter === "MISSING" || q.trim() ? " trong danh sách đang lọc" : ""}
              </button>
            )}
          </div>
        )}
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-slate-50 text-left text-xs text-slate-500">
              <tr>
                {editable && (
                  <th className="w-8 px-2 py-2">
                    <input type="checkbox" aria-label="Chọn cả trang" className="h-4 w-4 accent-[#21409A]" checked={pageAllSelected}
                      onChange={() => setSelected((sel) => { const n = new Set(sel); pageRows.forEach((r) => (pageAllSelected ? n.delete(r.evaluationId) : n.add(r.evaluationId))); return n; })} />
                  </th>
                )}
                <th className="px-2 py-2">Họ tên</th><th className="px-2 py-2">Xếp loại</th>
                <th className="px-2 py-2">Ý kiến tập thể (tự sinh)</th><th className="px-2 py-2">Nhận xét của lãnh đạo</th><th className="px-2 py-2 text-right">Mẫu 01/02</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.map((r) => (
                <tr key={r.evaluationId} className={`border-t border-slate-100 align-top ${selected.has(r.evaluationId) ? "bg-blue-50/60" : ""}`}>
                  {editable && (
                    <td className="px-2 py-2">
                      <input type="checkbox" aria-label={`Chọn ${r.fullName}`} className="h-4 w-4 accent-[#21409A]" checked={selected.has(r.evaluationId)} onChange={() => toggle(r.evaluationId)} />
                    </td>
                  )}
                  <td className="px-2 py-2 font-medium text-slate-900">{r.fullName}{r.cstdcs && <span className="ml-1 rounded bg-amber-100 px-1 text-xs text-amber-800">CSTĐCS</span>}</td>
                  <td className="px-2 py-2 text-slate-700">{(r.rating && RATING_LABELS[r.rating]) || "—"}{r.rerated && <div className="text-xs text-amber-700">đơn vị xếp loại lại</div>}</td>
                  <td className="max-w-xs px-2 py-2 text-xs text-slate-600">{r.collectiveOpinion || "—"}</td>
                  <td className="max-w-sm px-2 py-2">
                    {r.leaderComment?.trim()
                      ? <span className="flex gap-1 text-slate-800"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />{r.leaderComment}</span>
                      : <span className="text-xs text-red-700">Chưa có</span>}
                    {editable && (
                      <button type="button" className="mt-1 flex items-center gap-1 text-xs text-[#21409A] hover:underline"
                        onClick={() => { choose([r.evaluationId]); setComment(r.leaderComment ?? ""); }}>
                        <PencilLine className="h-3 w-3" />Nhận xét riêng
                      </button>
                    )}
                  </td>
                  <td className="px-2 py-2 text-right">
                    <Button type="button" size="sm" variant="outline" className="h-7" onClick={() => onDownload(r)}><Download className="h-3.5 w-3.5" />Tải</Button>
                  </td>
                </tr>
              ))}
              {!rows.length && <tr><td colSpan={6} className="px-2 py-4 text-center text-slate-500">Chưa có hồ sơ được duyệt vào bình xét.</td></tr>}
              {rows.length > 0 && !visible.length && <tr><td colSpan={6} className="px-2 py-4 text-center text-slate-500">Không có người nào phù hợp.</td></tr>}
            </tbody>
          </table>
        </div>
        {visible.length > PAGE_SIZE && (
          <Pagination page={safePage} pageSize={PAGE_SIZE} totalElements={visible.length} totalPages={totalPages} onPageChange={setPage} />
        )}
        <p className="text-xs text-slate-500">
          Trưởng khoa không nằm trong danh sách: phần nhận xét của lãnh đạo đối với Trưởng khoa do Ban giám hiệu ghi. Ngày và chữ ký của phần này lấy lúc <strong>Ký duyệt & nộp</strong>.
        </p>
      </CardContent>
    </Card>
  );
}
