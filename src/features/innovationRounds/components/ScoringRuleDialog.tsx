import { useState } from "react";
import { draftKey, readDraft, useAutoSaveDraft } from "@/lib/localDraft";
import { DraftRestoredNote } from "@/components/common/DraftRestoredNote";
import { useAuth } from "@/context/AuthContext";
import DOMPurify from "dompurify";
import { toast } from "sonner";
import { BookOpen, FileSpreadsheet, FileText, ListChecks, Scale, Upload, X } from "lucide-react";
import { SectionHeader } from "@/components/common/SectionHeader";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getErrorMessage } from "@/lib/utils";
import type { InnovationDecisionRequest } from "@/services/innovationRound.types";
import { decisionFileApi, pdfProblem, type ScoringRuleSet } from "../scoringRuleApi";
import { downloadScoringTemplate, parseScoringExcel } from "../scoringExcel";
import { ScoringCriteriaEditor } from "./ScoringCriteriaEditor";
import { WordMiniEditor } from "./WordMiniEditor";

/** Chế độ của hộp bộ quy tắc: xem / sửa / tạo. */
export type ScoringRuleDialogMode = "view" | "edit" | "create";
/** Giá trị đang soạn + file PDF chọn mới / gỡ (chỉ khi edit/create). */
export interface ScoringRuleDraft {
  value: InnovationDecisionRequest;
  file?: File | null;
  removeFile?: boolean;
}

/**
 * Một quyết định trong thư viện: xem chi tiết (chỉ đọc, cùng bố cục với form nhập) hoặc thêm / sửa.
 * Lưu do trang cha thực hiện qua {@code onSave} để dùng chung mutation và thông báo.
 */
export function ScoringRuleDialog({
  mode,
  rule,
  initial,
  saving,
  onClose,
  onSave,
  onEdit,
  onCopy,
  draftName,
}: {
  mode: ScoringRuleDialogMode;
  rule?: ScoringRuleSet;
  initial: InnovationDecisionRequest;
  saving?: boolean;
  onClose: () => void;
  onSave?: (draft: ScoringRuleDraft) => void;
  onEdit?: () => void;
  onCopy?: () => void;
  /** khoá lưu tạm phần đang nhập (tạo / sửa); trang gọi xoá khi lưu xong */
  draftName?: string;
}) {
  const readOnly = mode === "view";
  const localKey = draftKey(useAuth().user?.id, draftName ?? "scoring-rule:none");
  const [restored, setRestored] = useState(() =>
    draftName && !readOnly ? readDraft<InnovationDecisionRequest>(localKey) : null,
  );
  const [draft, setDraft] = useState<ScoringRuleDraft>({ value: restored?.value ?? initial });
  const discardLocal = useAutoSaveDraft(localKey, draft.value, { enabled: !!draftName && !readOnly && !saving });
  const value = draft.value;
  const change = (patch: Partial<InnovationDecisionRequest>) =>
    setDraft((d) => ({ ...d, value: { ...d.value, ...patch } }));
  const currentFile = mode === "edit" || readOnly ? rule?.decisionFileName : undefined;
  const pickPdf = (file: File | undefined) => {
    if (!file) return;
    const problem = pdfProblem(file);
    if (problem) {
      toast.error(problem);
      return;
    }
    setDraft((d) => ({ ...d, file, removeFile: false }));
  };
  const importExcel = async (file: File | undefined) => {
    if (!file) return;
    try {
      const { criteria, problems } = await parseScoringExcel(file);
      if (criteria.length) change({ scoringCriteriaRequests: criteria });
      if (problems.length) problems.slice(0, 4).forEach((p) => toast.warning(p));
      else toast.success(`Đã nhập ${criteria.length} tiêu chí từ Excel`);
    } catch (e) {
      toast.error(getErrorMessage(e, "Không thể đọc file Excel"));
    }
  };
  const title = readOnly ? rule?.title : mode === "edit" ? "Sửa quyết định" : "Thêm quyết định";

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !saving) onClose();
      }}
    >
      <DialogContent
        className="max-h-[92dvh] overflow-y-auto sm:max-w-3xl"
        onOpenAutoFocus={(e) => {
          if (readOnly) e.preventDefault();
        }}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {!readOnly && <DialogDescription>Thay đổi không ảnh hưởng đợt đã tạo.</DialogDescription>}
        </DialogHeader>
        {restored && (
          <DraftRestoredNote
            at={restored.at}
            onDiscard={() => {
              discardLocal();
              setRestored(null);
              setDraft({ value: initial });
            }}
          />
        )}
        <form
          className="space-y-6"
          onSubmit={(e) => {
            e.preventDefault();
            if (!readOnly) onSave?.(draft);
          }}
        >
          <section className="space-y-3">
            <SectionHeader icon={FileText} title="Thông tin quyết định" />
            {!readOnly && (
              <div className="space-y-1">
                <Label htmlFor="rule-title">
                  Tên quyết định <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="rule-title"
                  required
                  value={value.title ?? ""}
                  onChange={(e) => change({ title: e.target.value })}
                />
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="rule-number">
                  Số quyết định {!readOnly && <span className="text-red-500">*</span>}
                </Label>
                <Input
                  id="rule-number"
                  required
                  readOnly={readOnly}
                  placeholder="VD: 142/QĐ-ĐHCN"
                  value={value.decisionNumber ?? ""}
                  onChange={(e) => change({ decisionNumber: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="rule-date">Ngày ban hành</Label>
                {readOnly ? (
                  <Input
                    id="rule-date"
                    readOnly
                    value={value.issuedDate ? new Date(value.issuedDate).toLocaleDateString("vi-VN") : "—"}
                  />
                ) : (
                  <Input
                    id="rule-date"
                    type="date"
                    value={value.issuedDate ?? ""}
                    onChange={(e) => change({ issuedDate: e.target.value || undefined })}
                  />
                )}
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="rule-file">File PDF</Label>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                {draft.file ? (
                  <span>{draft.file.name}</span>
                ) : currentFile && !draft.removeFile ? (
                  <Button
                    type="button"
                    variant="link"
                    className="h-auto p-0"
                    onClick={() =>
                      rule &&
                      decisionFileApi
                        .open(rule.id)
                        .catch((e) => toast.error(getErrorMessage(e, "Không thể mở file PDF")))
                    }
                  >
                    {currentFile}
                  </Button>
                ) : (
                  <span className="text-slate-500">Chưa có file</span>
                )}
                {!readOnly && (draft.file || (currentFile && !draft.removeFile)) && (
                  <Button
                    type="button"
                    variant="dangerSoft"
                    size="sm"
                    className="h-7 gap-1"
                    onClick={() => setDraft((d) => ({ ...d, file: null, removeFile: true }))}
                  >
                    <X className="h-4 w-4" />
                    Gỡ
                  </Button>
                )}
                {!readOnly && (
                  <label className="inline-flex cursor-pointer items-center gap-1 rounded border border-dashed px-3 py-1 text-[#21409A] hover:bg-slate-50">
                    <Upload className="h-4 w-4" />
                    Chọn file
                    <input
                      id="rule-file"
                      type="file"
                      accept=".pdf,application/pdf"
                      className="sr-only"
                      onChange={(e) => {
                        pickPdf(e.target.files?.[0]);
                        e.target.value = "";
                      }}
                    />
                  </label>
                )}
              </div>
            </div>
          </section>

          <section className="space-y-3">
            <SectionHeader icon={BookOpen} title="Tiêu chuẩn công nhận" />
            {readOnly ? (
              value.contentGuide ? (
                <div
                  className="prose prose-sm max-w-none text-slate-700"
                  dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(value.contentGuide) }}
                />
              ) : (
                <p className="text-sm text-slate-500">Chưa có nội dung.</p>
              )
            ) : (
              <WordMiniEditor
                value={value.contentGuide ?? ""}
                onChange={(v) => change({ contentGuide: v })}
                placeholder="Nội dung Điều 4…"
              />
            )}
          </section>

          <section className="space-y-3">
            <SectionHeader
              icon={ListChecks}
              title="Thang điểm"
              actions={
                !readOnly && (
                  <>
                    <Button
                      type="button"
                      variant="soft"
                      size="sm"
                      onClick={() => void downloadScoringTemplate(value.scoringCriteriaRequests)}
                    >
                      <FileSpreadsheet className="h-4 w-4" />
                      Tải file mẫu
                    </Button>
                    <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-dashed border-[#21409A] px-3 py-1 text-sm text-[#21409A] hover:bg-slate-50">
                      <Upload className="h-4 w-4" />
                      Nhập Excel
                      <input
                        type="file"
                        accept=".xlsx,.xls"
                        className="sr-only"
                        onChange={(e) => {
                          void importExcel(e.target.files?.[0]);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  </>
                )
              }
            />
            {!readOnly && (
              <p className="text-xs text-slate-500">
                File Excel thay toàn bộ thang điểm; tổng điểm các tiêu chí phải bằng 100.
              </p>
            )}
            <ScoringCriteriaEditor
              readOnly={readOnly}
              criteria={value.scoringCriteriaRequests ?? []}
              passingScore={value.passingScore ?? 80}
              onChange={(v) => change({ scoringCriteriaRequests: v })}
              onPassingScore={(v) => change({ passingScore: v })}
            />
          </section>

          <section className="space-y-3">
            <SectionHeader icon={Scale} title="Chấm lệch" />
            <p className="text-xs text-slate-500">
              So với trung vị phiếu của hội đồng; phiếu lệch phải xử lý trước khi đóng hội đồng.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="rule-deviation">Lệch tổng điểm</Label>
                <Input
                  id="rule-deviation"
                  type="number"
                  min={1}
                  max={100}
                  readOnly={readOnly}
                  value={value.deviationThreshold ?? 15}
                  onChange={(e) => change({ deviationThreshold: Number(e.target.value) || undefined })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="rule-criterion-deviation">Lệch theo tiêu chí (%)</Label>
                <Input
                  id="rule-criterion-deviation"
                  type="number"
                  min={1}
                  max={100}
                  readOnly={readOnly}
                  value={value.criterionDeviationPct ?? 40}
                  onChange={(e) => change({ criterionDeviationPct: Number(e.target.value) || undefined })}
                />
              </div>
            </div>
          </section>

          {/* DialogContent có p-6: kéo footer ra sát mép để che kín phần nội dung cuộn bên dưới */}
          <div className="sticky -bottom-6 z-10 -mx-6 -mb-6 flex justify-end gap-2 border-t bg-white px-6 pb-6 pt-3">
            {readOnly ? (
              <>
                <Button type="button" variant="ghost" onClick={onClose}>
                  Đóng
                </Button>
                {onCopy && (
                  <Button type="button" variant="soft" onClick={onCopy}>
                    Sao chép
                  </Button>
                )}
                {onEdit && (
                  <Button type="button" variant="soft" onClick={onEdit}>
                    Sửa
                  </Button>
                )}
              </>
            ) : (
              <>
                <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>
                  Hủy
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? "Đang lưu…" : "Lưu"}
                </Button>
              </>
            )}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
