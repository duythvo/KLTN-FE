import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { formTemplateApi } from "@/features/formTemplates/api";
import { markerTemplateApi } from "@/features/formTemplates/markerApi";
import { TemplateVersionHistory } from "@/features/formTemplates/components/TemplateVersionHistory";
import { DeleteMarkerTemplate } from "@/features/formTemplates/components/DeleteMarkerTemplate";
import { TemplateDocxEditor } from "@/features/templateEditorV3/TemplateDocxEditor";
import { CreateTemplateDialog } from "@/features/templateEditorV3/CreateTemplateDialog";
import { innovationRoundApi } from "@/features/innovationRounds/api";
import type { FieldSchema, MarkerTemplateSaveRequest } from "@/services/formTemplate.types";
import { AUDIENCES, rememberSavedTemplate, TEMPLATE_TYPES, V3_BASE, v3Routes, type V3UploadState } from "@/features/templateEditorV3/templateMeta";

/**
 * Engine v3 template editor: the uploaded Word file is edited as Word (SuperDoc), variables are content controls.
 * Routes: /templates-v3/new and /templates-v3/:id (menu "Biểu mẫu Word v3"); the older /templates/new and
 * /templates/:id/visual-editor entry points still open it for v3 templates.
 */
export default function TemplateDocxEditorPage() {
  const { id } = useParams();
  const location = useLocation();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const cache = useQueryClient();
  const state = (location.state ?? {}) as V3UploadState;
  const inWorkspace = location.pathname.startsWith(V3_BASE);
  const listPath = inWorkspace ? v3Routes.list : "/innovation-rounds?tab=templates";

  const [original, setOriginal] = useState<File | null>(state.file ?? null);
  const [working, setWorking] = useState<File | null>(state.file ?? null);
  /** SHA-256 of the original of the opened version: saving again does not upload it (cleared when another file is picked) */
  const [storedOriginalSha, setStoredOriginalSha] = useState<string | null>(null);
  const [fields, setFields] = useState<FieldSchema[] | undefined>();
  const [name, setName] = useState(state.name ?? state.file?.name.replace(/\.docx$/i, "") ?? "");
  const [round, setRound] = useState<string | null>(state.innovationRoundId ?? params.get("roundId") ?? null);
  // a new template without a file: the "Tạo biểu mẫu" dialog, with the editor starting behind it
  const creating = !id && !original;
  const rounds = useQuery({
    queryKey: ["templates-v3", "rounds"], enabled: creating,
    queryFn: async () => (await innovationRoundApi.getAll({ page: 0, size: 100 })).data.result.content,
  });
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
      setStoredOriginalSha(version.originalSha256 ?? null);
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
    setStoredOriginalSha(null);
    setFields([]);
    if (!name) setName(f.name.replace(/\.docx$/i, ""));
  };

  const save = async (schema: FieldSchema[], compiled: Blob) => {
    if (!original) throw new Error("Chưa có file Word.");
    if (!name.trim()) throw new Error("Vui lòng nhập tên template.");
    // a new version of an opened template: the original is unchanged, only its hash is sent
    const reuse = !!id && !!storedOriginalSha;
    if ((reuse ? 0 : original.size) + compiled.size > 9.5 * 1024 * 1024) throw new Error("Tổng hai file vượt giới hạn upload 10 MB của hệ thống.");
    setSaving(true);
    try {
      const metadata: MarkerTemplateSaveRequest = {
        name: name.trim(), engineVersion: "v3", schemaVersion: 2, fields: schema,
        innovationRoundId: round || null, templateType, targetAudience: audience,
        ...(reuse ? { originalSha256: storedOriginalSha! } : {}),
      };
      const addVersion = async () => {
        try {
          return await markerTemplateApi.addVersion(id!, metadata, reuse ? null : original, compiled);
        } catch (e) {
          // someone saved another original meanwhile: send ours after all
          const message = (e as { response?: { data?: { message?: string } } }).response?.data?.message ?? "";
          if (!reuse || !message.includes("gửi lại file gốc")) throw e;
          return markerTemplateApi.addVersion(id!, { ...metadata, originalSha256: undefined }, original, compiled);
        }
      };
      const response = id ? await addVersion() : await markerTemplateApi.create(metadata, original, compiled);
      // every cached list/detail is stale, but nothing is refetched now (pages refetch when shown)
      await cache.invalidateQueries({ refetchType: "none" });
      setDirty(false);
      toast.success("Đã lưu biểu mẫu.");
      rememberSavedTemplate(response.data.result.id);
      // Back to the page the editor was opened from (workspace list, "Cấu hình biểu mẫu" tab…); it reloads its list.
      if ((window.history.state?.idx ?? 0) > 0) navigate(-1);
      else navigate(listPath, { replace: true });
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
            {id && <DeleteMarkerTemplate id={id} name={name} disabled={saving} onDeleted={() => navigate(listPath)} />}
            {id && <Button size="sm" variant="outline" onClick={() => navigate(inWorkspace ? v3Routes.fill(id) : `/templates/${id}/test-form`)}>Điền thử</Button>}
            <Button size="sm" variant="outline" onClick={() => navigate(listPath)}><X className="size-4 text-rose-600" />Đóng</Button>
          </div>
        </div>
      </div>

      {loading && <p role="status" className="text-sm text-slate-600">Đang mở template…</p>}
      {error && <p role="alert" className="rounded border border-red-300 bg-white p-3 text-red-700">{error}</p>}

      {creating && (
        <CreateTemplateDialog
          initial={{ name: state.name, innovationRoundId: round, templateType: state.templateType, targetAudience: state.targetAudience }}
          rounds={rounds.data ?? []}
          onClose={() => navigate(listPath)}
          onStart={(start) => {
            pickFile(start.file);
            if (start.name) setName(start.name);
            setRound(start.innovationRoundId ?? null);
            if (start.templateType) setTemplateType(start.templateType);
            if (start.targetAudience) setAudience(start.targetAudience);
          }}
        />
      )}

      {(working || creating) && !loading && !error && (
        <TemplateDocxEditor
          // a new template keeps the editor it started behind the dialog; an opened one is mounted with its file
          key={id && working ? `${working.name}.${working.size}.${working.lastModified}` : "editor"}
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
