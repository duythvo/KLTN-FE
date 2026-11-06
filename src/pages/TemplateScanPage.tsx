import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { BookOpen, Info, List, Save, Upload, X } from "lucide-react";
import { formTemplateApi } from "@/features/formTemplates/api";
import { markerTemplateApi } from "@/features/formTemplates/markerApi";
import { TemplateScanReview } from "@/features/formTemplates/components/TemplateScanReview";
import { TemplateLibraryModal, type PresetLibraryTemplate } from "@/features/formTemplates/components/TemplateLibraryModal";
import { RoundTemplatesModal } from "@/features/formTemplates/components/RoundTemplatesModal";
import { scanDocx } from "@/lib/docx-scan";
import type { FieldCandidate, ScanResult } from "@/lib/docx-scan";
import type { MarkerTemplateSaveRequest } from "@/services/formTemplate.types";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { TemplateVersionHistory } from "@/features/formTemplates/components/TemplateVersionHistory";
import { DeleteMarkerTemplate } from "@/features/formTemplates/components/DeleteMarkerTemplate";

interface UploadState {
  file?: File;
  name?: string;
  innovationRoundId?: string;
  templateType?: string;
  targetAudience?: string;
}

const TEMPLATE_TYPES = [
  { value: "MAU_1", label: "Mẫu 1 - Đề nghị xét công nhận sáng kiến" },
  { value: "MAU_2", label: "Mẫu 2 - Báo cáo mô tả sáng kiến" },
  { value: "MAU_3", label: "Mẫu 3 - Biên bản họp đơn vị đánh giá sáng kiến" },
  { value: "MAU_4", label: "Mẫu 4 - Tổng hợp đề nghị công nhận sáng kiến" },
  { value: "MAU_5", label: "Mẫu 5 - Tổng hợp có chấm điểm" },
];

export default function TemplateScanPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const cache = useQueryClient();
  const [params] = useSearchParams();
  const state = (location.state ?? {}) as UploadState;

  const [file, setFile] = useState<File | null>(null);
  const [scan, setScan] = useState<ScanResult | null>(null);
  const [initial, setInitial] = useState<FieldCandidate[]>();
  const [name, setName] = useState(state.name ?? "");
  const [round, setRound] = useState<string | null>(state.innovationRoundId ?? params.get("roundId") ?? null);
  const [templateType, setTemplateType] = useState(state.templateType ? state.templateType.toUpperCase() : "MAU_1");
  const [audience, setAudience] = useState(state.targetAudience ?? "Viên chức/Người lao động");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [dirty, setDirty] = useState(false);

  // Modals & Toasts
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [roundModalOpen, setRoundModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    let canceled = false;
    void (async () => {
      if (id) {
        const detail = (await formTemplateApi.getById(id)).data.result;
        if (detail.engineVersion !== "v2" || !detail.version)
          throw new Error("Template v1 cần được nâng cấp trước khi dùng màn hình này.");
        const version = detail.version;
        const [original, compiled] = await Promise.all([
          markerTemplateApi.download(id, version.id, "original"),
          markerTemplateApi.download(id, version.id, "compiled"),
        ]);
        const parsed = await scanDocx(compiled.data);
        if (canceled) return;
        setName(detail.name);
        setRound(detail.innovationRoundId ?? null);
        setTemplateType(detail.templateType || "mau_1");
        setAudience(detail.targetAudience || "Viên chức/Người lao động");
        setFile(new File([original.data], detail.originalFileName || "template.docx"));
        setInitial(
          parsed.candidates
            .filter((c) => c.detector === "marker")
            .map((c) => ({
              ...c,
              field: version.fieldsV2Json?.find((f) => f.name === c.field.name) ?? c.field,
            }))
        );
        setScan(parsed);
      } else if (state.file) {
        const parsed = await scanDocx(state.file);
        if (!canceled) {
          setFile(state.file);
          setScan(parsed);
        }
      }
    })()
      .catch((e) => {
        if (!canceled) setError(e instanceof Error ? e.message : "Không mở được template.");
      })
      .finally(() => {
        if (!canceled) setBusy(false);
      });
    return () => {
      canceled = true;
    };
  }, [id, state.file]);

  const handleDeleteTemplate = async (tplId: string) => {
    try {
      try {
        await formTemplateApi.clearAllRunFields(tplId);
      } catch {
        await formTemplateApi.delete(tplId);
      }
      toast.success("Đã xóa cấu hình biểu mẫu thành công");
      cache.invalidateQueries({ queryKey: ["form-templates"] });
      cache.invalidateQueries({ queryKey: ["form-templates-library"] });
      cache.invalidateQueries({ queryKey: ["run-fields"] });
      cache.invalidateQueries({ queryKey: ["preview-runs"] });
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || "Không thể xóa biểu mẫu");
    }
  };

  const selectFile = async (selected?: File) => {
    if (!selected) return;
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      const parsed = await scanDocx(selected);
      setFile(selected);
      setScan(parsed);
      setInitial(undefined);
      setDirty(true);
      if (!name) setName(selected.name.replace(/\.docx$/i, ""));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không đọc được Word.");
    } finally {
      setBusy(false);
    }
  };

  const handleLibrarySelect = (preset: PresetLibraryTemplate) => {
    setName(preset.name);
    setAudience(preset.targetAudience);
    setTemplateType(preset.id);
    setToastMessage("Đã load mẫu từ thư viện. Các trường tham chiếu cần được cấu hình lại.");
    setDirty(true);
    setTimeout(() => {
      setToastMessage(null);
    }, 6000);
  };

  const save = async (
    fields: FieldCandidate[],
    compiled: Blob,
    intent: "configure" | "fill" = "configure"
  ) => {
    if (!file || !name.trim()) throw new Error("Vui lòng nhập tên template và chọn file Word.");
    if (file.size + compiled.size > 9.5 * 1024 * 1024)
      throw new Error("Tổng hai file vượt giới hạn upload 10 MB của hệ thống.");
    setSaving(true);
    try {
      const metadata: MarkerTemplateSaveRequest = {
        name: name.trim(),
        engineVersion: "v2",
        schemaVersion: 1,
        fields: fields.map((c) => c.field),
        innovationRoundId: round || null,
        templateType: templateType ? templateType.toUpperCase() : "MAU_1",
        targetAudience: audience,
      };
      const response = id
        ? await markerTemplateApi.addVersion(id, metadata, file, compiled)
        : await markerTemplateApi.create(metadata, file, compiled);
      await cache.invalidateQueries({ queryKey: ["form-templates"] });
      await cache.invalidateQueries({ queryKey: ["form-templates-library"] });
      await cache.invalidateQueries({ queryKey: ["template-engine"] });
      await cache.invalidateQueries();
      toast.success("Lưu biểu mẫu thành công!");
      setSaved(true);
      setDirty(false);
      navigate(
        `/templates/${response.data.result.id}/${intent === "fill" ? "test-form" : "visual-editor"}`,
        { replace: true }
      );
    } catch (e) {
      const response = e as { response?: { data?: { message?: string } } };
      throw new Error(
        response.response?.data?.message ||
          (e instanceof Error ? e.message : "Không lưu được template."),
        { cause: e }
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="space-y-4">
      {/* Toast Notification (Hình 1) */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 flex items-center gap-3 rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 shadow-lg text-slate-800 text-sm max-w-md animate-in fade-in slide-in-from-top-2">
          <Info className="size-5 text-sky-600 shrink-0" />
          <p className="flex-1 font-medium">{toastMessage}</p>
          <button
            type="button"
            className="rounded p-1 text-slate-400 hover:text-slate-700"
            onClick={() => setToastMessage(null)}
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      {/* Header Bar matching Hình 1 */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">Cấu hình biểu mẫu</h1>
            <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
              Đợt 1 • 2028 (Bản nháp)
            </span>
            {dirty && (
              <span className="rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">
                Chưa lưu
              </span>
            )}
          </div>

          {/* Action Buttons (Hình 1: [✕ Hủy] [💾 Lưu mẫu] [📖 Thư viện mẫu] [📋 Danh sách mẫu]) */}
          <div className="flex flex-wrap items-center gap-2">
            {id && (
              <DeleteMarkerTemplate
                id={id}
                name={name}
                disabled={saving}
                onDeleted={() => navigate("/innovation-rounds?tab=templates")}
              />
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="text-slate-700 border-slate-300 hover:bg-slate-50 gap-1.5"
              onClick={() => navigate("/innovation-rounds?tab=templates")}
            >
              <X className="size-4 text-rose-600" />
              Hủy
            </Button>
            <Button
              type="button"
              size="sm"
              className="bg-[#21409A] hover:bg-[#1a347d] text-white gap-1.5 font-semibold"
              disabled={saving || !file}
              onClick={() => {
                const saveBtn = document.querySelector<HTMLButtonElement>("button[data-save-template]");
                if (saveBtn) {
                  saveBtn.click();
                } else {
                  toast.error("Vui lòng chờ bản xem trước Word sẵn sàng để lưu.");
                }
              }}
            >
              <Save className="size-4" />
              {saving ? "Đang lưu…" : "Lưu mẫu"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="text-teal-700 border-teal-200 hover:bg-teal-50 gap-1.5"
              onClick={() => setLibraryOpen(true)}
            >
              <BookOpen className="size-4" />
              Thư viện mẫu
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="text-slate-700 border-slate-300 hover:bg-slate-50 gap-1.5"
              onClick={() => setRoundModalOpen(true)}
            >
              <List className="size-4" />
              Danh sách mẫu
            </Button>
          </div>
        </div>

        {/* Name input */}
        <div className="pt-3">
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Tên template
            <input
              className="mt-1 block w-full rounded border border-slate-300 bg-white p-2 text-sm text-slate-900 focus:outline-2 focus:outline-[#21409A]"
              value={name}
              placeholder="Nhập tên biểu mẫu..."
              onChange={(e) => {
                setName(e.target.value);
                setDirty(true);
              }}
            />
          </label>
        </div>

        {/* Filter Controls (Hình 1: ĐỢT SÁNG KIẾN | LOẠI MẪU BIỂU | ĐỐI TƯỢNG) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 text-xs font-medium text-slate-600">
          <div>
            <label className="block uppercase tracking-wider text-[11px] font-semibold text-slate-500 mb-1">
              Đợt sáng kiến
            </label>
            <select
              className="w-full rounded border border-slate-300 bg-white p-2 text-sm text-slate-800 focus:outline-2 focus:outline-[#21409A]"
              value={round || "round_1"}
              onChange={(e) => {
                setRound(e.target.value);
                setDirty(true);
              }}
            >
              <option value="round_1">Đợt 1 (2028)</option>
              <option value="round_2">Đợt 2 (2028)</option>
            </select>
          </div>

          <div>
            <label className="block uppercase tracking-wider text-[11px] font-semibold text-slate-500 mb-1">
              Loại mẫu biểu
            </label>
            <select
              className="w-full rounded border border-slate-300 bg-white p-2 text-sm text-slate-800 focus:outline-2 focus:outline-[#21409A]"
              value={templateType}
              onChange={(e) => {
                setTemplateType(e.target.value);
                const matched = TEMPLATE_TYPES.find((t) => t.value === e.target.value);
                if (matched) setName(matched.label);
                setDirty(true);
              }}
            >
              {TEMPLATE_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block uppercase tracking-wider text-[11px] font-semibold text-slate-500 mb-1">
              Đối tượng
            </label>
            <select
              className="w-full rounded border border-slate-300 bg-white p-2 text-sm text-slate-800 focus:outline-2 focus:outline-[#21409A]"
              value={audience}
              onChange={(e) => {
                setAudience(e.target.value);
                setDirty(true);
              }}
            >
              <option value="Viên chức/Người lao động">Viên chức/Người lao động</option>
              <option value="Đơn vị/Khoa/Viện">Đơn vị/Khoa/Viện</option>
            </select>
          </div>
        </div>

        {/* File word selector fallback */}
        {!id && !file && (
          <div className="mt-4 rounded-lg border-2 border-dashed border-blue-200 bg-blue-50/40 p-4 text-center">
            <label className="cursor-pointer font-medium text-[#21409A] hover:underline flex items-center justify-center gap-2">
              <Upload className="size-4" />
              File Word (.docx) mẫu để tải lên
              <input
                className="sr-only"
                type="file"
                aria-label="File Word"
                accept=".docx"
                disabled={busy || saving}
                onChange={(e) => void selectFile(e.target.files?.[0])}
              />
            </label>
          </div>
        )}
      </div>

      {busy && <p role="status" className="p-2 text-sm text-slate-600">Đang đọc tài liệu Word…</p>}
      {error && <p role="alert" className="rounded border border-red-300 p-3 text-red-700 bg-white">{error}</p>}
      {saved && <p role="status" className="text-green-800 font-medium">Đã lưu template thành công.</p>}

      {id && <TemplateVersionHistory templateId={id} />}

      {/* Main Review & Canvas Component */}
      {scan && file && (
        <TemplateScanReview
          key={scan.source.sourceHash}
          scan={scan}
          initial={initial}
          original={file}
          saving={saving}
          onSave={save}
          canFillAfterSave
          onDirty={() => setDirty(true)}
        />
      )}

      {/* Modals */}
      <TemplateLibraryModal
        open={libraryOpen}
        onOpenChange={setLibraryOpen}
        onSelectTemplate={handleLibrarySelect}
      />
      <RoundTemplatesModal
        open={roundModalOpen}
        onOpenChange={setRoundModalOpen}
        roundName="Đợt 1"
        roundYear={2028}
        onEditTemplate={(tplId) => navigate(`/templates/${tplId}/visual-editor`)}
        onDeleteTemplate={handleDeleteTemplate}
        onCreateNew={() => navigate("/templates/new")}
      />
    </main>
  );
}
