import { DynamicTemplateForm, hasDynamicSources } from "@/features/formTemplates/components/DynamicTemplateForm";
import type { SourceContext } from "@/services/formTemplate.types";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { TEMPLATE_MESSAGES as M } from "@/constants/messages";
import { useOptionalAuth } from "@/context/AuthContext";
import { MarkerTemplateForm } from "@/features/formTemplates/components/MarkerTemplateForm";
import { saveDownload } from "@/features/formTemplates/download";
import { markerTemplateApi } from "@/features/formTemplates/markerApi";
import type { MarkerFormValues } from "@/features/formTemplates/markerFormValidation";
import { isRecord } from "@/features/formTemplates/markerFormValidation";
import { apiClient,getStoredToken } from "@/lib/axios";
import type { FormTemplateDetailResponse } from "@/services/formTemplate.types";
import { useState } from "react";

export default function MarkerTemplateFormPage({ template, savedValues, documentId, onSaved, sourceContext }: {
  sourceContext?: SourceContext; template: FormTemplateDetailResponse; savedValues?: MarkerFormValues; documentId?: string; onSaved?: (documentId: string) => void;
}) {
  const version = template.version!;
  const user = useOptionalAuth()?.user;
  let actor = "session";
  try { actor = String(JSON.parse(atob((getStoredToken() ?? "").split(".")[1])).sub ?? actor); }
  catch { /* Standalone previews have no authenticated identity. */ }
  const key = `kltn.marker-form.${actor}.${version.id}`;
  const [initial] = useState<MarkerFormValues>(() => {
    if (savedValues !== undefined) return savedValues;
    try { const value = JSON.parse(localStorage.getItem(key) ?? "{}"); return isRecord(value) ? value : {}; }
    catch { return {}; }
  });
  const [generated, setGenerated] = useState("");
  const [submittedValues, setSubmittedValues] = useState<MarkerFormValues | null>(null);
  const [error, setError] = useState("");
  const [draftError, setDraftError] = useState("");
  const readOnly = savedValues !== undefined || submittedValues !== null;
  const savedId = documentId || generated;

  const download = async (id: string, format: "docx" | "pdf") => {
    const response = await apiClient.get<Blob>(`/api/documents/${id}/download`, { params: { format }, responseType: "blob" });
    saveDownload(response.data, `${template.name}.${format}`);
  };

  return <main className="w-full min-w-0 space-y-5">
    <PageHeader title={template.name} breadcrumbs={[{ label: template.name }]} badge={readOnly ? <span className="text-sm text-slate-600">Chỉ xem</span> : undefined} />
    {draftError && <p role="status" className="text-sm text-amber-800">{draftError}</p>}
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {hasDynamicSources(version.fieldsV2Json ?? []) ? <DynamicTemplateForm templateId={template.id} versionId={version.id} fields={version.fieldsV2Json ?? []}
      initialValues={savedValues ?? submittedValues ?? initial} initialContext={sourceContext} roundId={template.innovationRoundId ?? undefined} readOnly={readOnly}
      onSubmit={readOnly ? undefined : async (values, context) => {
        const response = await markerTemplateApi.generate(template.id, version.id, values, "blank", context);
        const id = response.data.result.generatedDocumentId; setSubmittedValues(values); setGenerated(id);
        try { localStorage.removeItem(key); } catch { /* Already saved on the server. */ }
        onSaved?.(id); try { await download(id, "docx"); } catch { setError(M.wordDownloadFailed); }
      }} /> : <MarkerTemplateForm key={`${version.id}.${savedId}`} fields={version.fieldsV2Json ?? []}
      readOnly={readOnly} initialValues={savedValues ?? submittedValues ?? initial} prefill={readOnly ? undefined : { user }}
      onChange={readOnly ? undefined : values => {
        try { localStorage.setItem(key, JSON.stringify(values)); setDraftError(""); }
        catch { setDraftError(M.draftStorageFailed); }
      }}
      onSubmit={readOnly ? undefined : async values => {
        setError("");
        const response = await markerTemplateApi.generate(template.id, version.id, values).catch(() => { throw new Error(M.formSubmitFailed); });
        const id = response.data.result.generatedDocumentId;
        setSubmittedValues(values);
        setGenerated(id);
        try { localStorage.removeItem(key); } catch { /* The saved document is already on the server. */ }
        onSaved?.(id);
        try { await download(id, "docx"); } catch { setError(M.wordDownloadFailed); }
      }} />}
    {savedId && <div className="flex flex-wrap gap-3">
      <Button variant="outline" onClick={() => void download(savedId, "docx").catch(() => setError(M.wordDownloadFailed))}>Tải Word</Button>
      <Button variant="outline" onClick={() => void download(savedId, "pdf").catch(() => setError(M.pdfDownloadFailed))}>Tải PDF</Button>
    </div>}
  </main>;
}
