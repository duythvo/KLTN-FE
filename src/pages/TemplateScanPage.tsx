import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { formTemplateApi } from "@/features/formTemplates/api";
import { markerTemplateApi } from "@/features/formTemplates/markerApi";
import { TemplateScanReview } from "@/features/formTemplates/components/TemplateScanReview";
import { scanDocx } from "@/lib/docx-scan";
import type { FieldCandidate, ScanResult } from "@/lib/docx-scan";
import type { MarkerTemplateSaveRequest } from "@/services/formTemplate.types";
import { Button } from "@/components/ui/button";
import {TemplateVersionHistory} from "@/features/formTemplates/components/TemplateVersionHistory";

interface UploadState { file?: File; name?: string; innovationRoundId?: string; templateType?: string; targetAudience?: string }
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
  const [round, setRound] = useState<string | null>(state.innovationRoundId ?? params.get("roundId"));
  const [templateType, setTemplateType] = useState(state.templateType);
  const [audience, setAudience] = useState(state.targetAudience);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    let canceled = false;
    void (async () => {
      if (id) {
        const detail = (await formTemplateApi.getById(id)).data.result;
        if (detail.engineVersion !== "v2" || !detail.version) throw new Error("Template v1 cần được nâng cấp trước khi dùng màn hình này.");
        const version = detail.version;
        const [original, compiled] = await Promise.all([markerTemplateApi.download(id, version.id, "original"), markerTemplateApi.download(id, version.id, "compiled")]);
        const parsed = await scanDocx(compiled.data);
        if (canceled) return;
        setName(detail.name); setRound(detail.innovationRoundId ?? null); setTemplateType(detail.templateType); setAudience(detail.targetAudience);
        setFile(new File([original.data], detail.originalFileName || "template.docx"));
        setInitial(parsed.candidates.map(c => ({ ...c, field: version.fieldsV2Json?.find(f => f.name === c.field.name) ?? c.field })));
        setScan(parsed);
      } else if (state.file) {
        const parsed = await scanDocx(state.file);
        if (!canceled) { setFile(state.file); setScan(parsed); }
      }
    })().catch(e => { if (!canceled) setError(e instanceof Error ? e.message : "Không mở được template."); }).finally(() => { if (!canceled) setBusy(false); });
    return () => { canceled = true; };
  }, [id, state.file]);
  const selectFile = async (selected?: File) => {
    if (!selected) return;
    setBusy(true); setError(""); setSaved(false);
    try {
      const parsed = await scanDocx(selected);
      setFile(selected); setScan(parsed); setInitial(undefined);
      if (!name) setName(selected.name.replace(/\.docx$/i, ""));
    } catch (e) { setError(e instanceof Error ? e.message : "Không đọc được Word."); }
    finally { setBusy(false); }
  };
  const save = async (fields: FieldCandidate[], compiled: Blob) => {
    if (!file || !name.trim()) throw new Error("Vui lòng nhập tên template và chọn file Word.");
    if (file.size + compiled.size > 9.5 * 1024 * 1024) throw new Error("Tổng hai file vượt giới hạn upload 10 MB của hệ thống.");
    setSaving(true);
    try {
      const metadata: MarkerTemplateSaveRequest = { name: name.trim(), engineVersion: "v2", schemaVersion: 1, fields: fields.map(c => c.field), innovationRoundId: round, templateType, targetAudience: audience };
      const response = id ? await markerTemplateApi.addVersion(id, metadata, file, compiled) : await markerTemplateApi.create(metadata, file, compiled);
      await cache.invalidateQueries();
      setSaved(true);
      navigate(`/templates/${response.data.result.id}/visual-editor`, { replace: true });
    } catch (e) {
      const response = e as { response?: { data?: { message?: string } } };
      throw new Error(response.response?.data?.message || (e instanceof Error ? e.message : "Không lưu được template."), { cause: e });
    } finally { setSaving(false); }
  };
  return <main className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-3xl font-semibold text-slate-900">{id ? "Cấu hình template" : "Tạo template từ Word"}</h1><div className="flex gap-2">{id&&<Button variant="outline" onClick={()=>navigate(`/templates/${id}/test-form`)}>Điền biểu mẫu</Button>}<Button variant="outline" onClick={() => navigate("/innovation-rounds?tab=templates")}>Về danh sách</Button></div></div>
    <div className="flex flex-wrap items-end gap-4 rounded border bg-white p-4"><label className="min-w-64 flex-1 text-sm">Tên template<input className="mt-1 block w-full rounded border p-2" value={name} onChange={e => setName(e.target.value)} /></label><label className="text-sm">{id ? "Thay file Word gốc" : "File Word"}<input className="mt-1 block max-w-full" type="file" accept=".docx" disabled={busy || saving} onChange={e => void selectFile(e.target.files?.[0])} /></label></div>
    {busy && <p role="status">Đang quét Word trên trình duyệt…</p>}
    {error && <p role="alert" className="rounded border border-red-300 p-3 text-red-700">{error}</p>}
    {saved && <p role="status" className="text-green-800">Đã lưu template.</p>}
    {id&&<TemplateVersionHistory templateId={id}/>}
    {scan && file && <TemplateScanReview key={scan.source.sourceHash} scan={scan} initial={initial} original={file} saving={saving} onSave={save} />}
  </main>;
}
