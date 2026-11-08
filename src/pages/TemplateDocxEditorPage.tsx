import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { FileText, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { formTemplateApi } from "@/features/formTemplates/api";
import { markerTemplateApi } from "@/features/formTemplates/markerApi";
import { TemplateVersionHistory } from "@/features/formTemplates/components/TemplateVersionHistory";
import { DeleteMarkerTemplate } from "@/features/formTemplates/components/DeleteMarkerTemplate";
import { TemplateDocxEditor } from "@/features/templateEditorV3/TemplateDocxEditor";
import type { FieldSchema, MarkerTemplateSaveRequest } from "@/services/formTemplate.types";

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
const AUDIENCES = ["Viên chức/Người lao động", "Đơn vị/Khoa/Viện"];

/**
 * Engine v3 template editor: the uploaded Word file is edited as Word (SuperDoc), variables are content controls.
 * Route: /templates/new (upload state) and /templates/:id/visual-editor for v3 templates.
 */
export default function TemplateDocxEditorPage() {
  const { id } = useParams();
  const location = useLocation();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const cache = useQueryClient();
  const state = (location.state ?? {}) as UploadState;

  const [original, setOriginal] = useState<File | null>(state.file ?? null);
  const [working, setWorking] = useState<File | null>(state.file ?? null);
  const [fields, setFields] = useState<FieldSchema[] | undefined>();
  const [name, setName] = useState(state.name ?? state.file?.name.replace(/\.docx$/i, "") ?? "");
  const [round] = useState<string | null>(state.innovationRoundId ?? params.get("roundId") ?? null);
  const [templateType, setTemplateType] = useState((state.templateType ?? "MAU_1").toUpperCase());
  const [audience, setAudience] = useState(state.targetAudience ?? AUDIENCES[0]);
  const [loading, setLoading] = useState(!!id);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (!id) return;
    let canceled = false;
    void (async () => {
      const detail = (await formTemplateApi.getById(id)).data.result;
      if (detail.engineVersion !== "v3" || !detail.version) throw new Error("Template này không dùng trình soạn thảo Word v3.");
      const version = detail.version;
      const [orig, compiled] = await Promise.all([
        markerTemplateApi.download(id, version.id, "original"),
        markerTemplateApi.download(id, version.id, "compiled"),
      ]);
      if (canceled) return;
      setName(detail.name);
      setTemplateType((detail.templateType || "MAU_1").toUpperCase());
      setAudience(detail.targetAudience || AUDIENCES[0]);
      setOriginal(new File([orig.data], detail.originalFileName || "template.docx"));
      setWorking(new File([compiled.data], detail.originalFileName || "template.docx"));
      setFields(version.fieldsV2Json ?? []);
    })()
      .catch((e) => !canceled && setError(e instanceof Error ? e.message : "Không mở được template."))
      .finally(() => !canceled && setLoading(false));
    return () => { canceled = true; };
  }, [id]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const pickFile = (f?: File) => {
    if (!f) return;
    if (!/\.docx$/i.test(f.name)) return toast.error("Chỉ hỗ trợ file Word .docx");
    setOriginal(f);
    setWorking(f);
    setFields([]);
    if (!name) setName(f.name.replace(/\.docx$/i, ""));
  };

  const save = async (schema: FieldSchema[], compiled: Blob) => {
    if (!original) throw new Error("Chưa có file Word.");
    if (!name.trim()) throw new Error("Vui lòng nhập tên template.");
    if (original.size + compiled.size > 9.5 * 1024 * 1024) throw new Error("Tổng hai file vượt giới hạn upload 10 MB của hệ thống.");
    setSaving(true);
    try {
      const metadata: MarkerTemplateSaveRequest = {
        name: name.trim(), engineVersion: "v3", schemaVersion: 2, fields: schema,
        innovationRoundId: round || null, templateType, targetAudience: audience,
      };
      const response = id
        ? await markerTemplateApi.addVersion(id, metadata, original, compiled)
        : await markerTemplateApi.create(metadata, original, compiled);
      await cache.invalidateQueries();
      setDirty(false);
      toast.success("Đã lưu biểu mẫu.");
      if (!id) navigate(`/templates/${response.data.result.id}/visual-editor`, { replace: true });
    } catch (e) {
      const problem = e as { response?: { data?: { message?: string; result?: string[] } } };
      throw new Error(problem.response?.data?.message || (e instanceof Error ? e.message : "Không lưu được template."), { cause: e });
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="space-y-3">
      <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <FileText className="size-5 text-[#21409A]" />
          <input
            aria-label="Tên template"
            className="min-w-[260px] flex-1 rounded border border-slate-300 p-2 text-sm font-semibold"
            placeholder="Tên biểu mẫu…"
            value={name}
            onChange={(e) => { setName(e.target.value); setDirty(true); }}
          />
          <select aria-label="Loại mẫu" className="rounded border border-slate-300 p-2 text-sm" value={templateType} onChange={(e) => { setTemplateType(e.target.value); setDirty(true); }}>
            {TEMPLATE_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
          <select aria-label="Đối tượng" className="rounded border border-slate-300 p-2 text-sm" value={audience} onChange={(e) => { setAudience(e.target.value); setDirty(true); }}>
            {AUDIENCES.map((a) => <option key={a}>{a}</option>)}
          </select>
          {dirty && <span className="rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs text-amber-800">Chưa lưu</span>}
          <div className="ml-auto flex gap-2">
            {id && <DeleteMarkerTemplate id={id} name={name} disabled={saving} onDeleted={() => navigate("/innovation-rounds?tab=templates")} />}
            {id && <Button size="sm" variant="outline" onClick={() => navigate(`/templates/${id}/test-form`)}>Điền thử</Button>}
            <Button size="sm" variant="outline" onClick={() => navigate("/innovation-rounds?tab=templates")}><X className="size-4 text-rose-600" />Đóng</Button>
          </div>
        </div>
      </div>

      {loading && <p role="status" className="text-sm text-slate-600">Đang mở template…</p>}
      {error && <p role="alert" className="rounded border border-red-300 bg-white p-3 text-red-700">{error}</p>}

      {!loading && !working && !error && (
        <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-blue-200 bg-blue-50/40 p-10 text-[#21409A]">
          <Upload className="size-6" />
          <span className="font-medium">Chọn file Word (.docx) để bắt đầu soạn biểu mẫu</span>
          <input type="file" accept=".docx" className="hidden" onChange={(e) => pickFile(e.target.files?.[0])} />
        </label>
      )}

      {working && !loading && (
        <TemplateDocxEditor
          key={`${working.name}.${working.size}.${working.lastModified}`}
          file={working}
          initialFields={fields}
          saving={saving}
          onSave={save}
          onDirty={() => setDirty(true)}
        />
      )}

      {id && <TemplateVersionHistory templateId={id} />}
    </main>
  );
}
