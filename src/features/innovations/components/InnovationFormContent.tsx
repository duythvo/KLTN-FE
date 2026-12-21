import { DynamicTemplateForm, hasDynamicSources } from "@/features/formTemplates/components/DynamicTemplateForm";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MarkerTemplateForm } from "@/features/formTemplates/components/MarkerTemplateForm";
import { TEMPLATE_MESSAGES as M } from "@/constants/messages";
import { innovationApi, type InnovationDocument } from "../api";

function SavedForm({ document, innovationId }: { document: InnovationDocument; innovationId: string }) {
  const saved = useQuery({
    queryKey: ["innovation-document-input", document.id],
    queryFn: async () => (await innovationApi.documentInput(document.id)).data.result,
    enabled: !!document.templateId,
  });
  if (!document.templateId) return <p className="text-sm text-slate-600">{M.savedFormUnavailable}</p>;
  if (saved.isPending)
    return (
      <p role="status" className="text-sm text-slate-600">
        {M.savedFormLoading}
      </p>
    );
  if (saved.isError)
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center gap-3 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
      >
        <p>{M.savedFormLoadFailed}</p>
        <Button variant="outline" size="sm" onClick={() => void saved.refetch()}>
          Thử lại
        </Button>
      </div>
    );
  if (hasDynamicSources(saved.data.version.fieldsV2Json ?? []))
    return (
      <DynamicTemplateForm
        templateId={saved.data.templateId}
        versionId={saved.data.version.id}
        fields={saved.data.version.fieldsV2Json ?? []}
        initialValues={saved.data.values}
        initialContext={saved.data.context ?? { innovationId }}
        readOnly
      />
    );
  return (
    <MarkerTemplateForm
      key={document.id}
      fields={saved.data.version.fieldsV2Json ?? []}
      initialValues={saved.data.values}
      readOnly
    />
  );
}

/** Nội dung các biểu mẫu đã điền của sáng kiến. */
export function InnovationFormContent({ innovationId }: { innovationId: string }) {
  const documents = useQuery({
    queryKey: ["innovation-documents", innovationId],
    queryFn: async () => (await innovationApi.documents(innovationId)).data.result,
  });
  if (documents.isPending)
    return (
      <p role="status" className="text-sm text-slate-600">
        {M.savedFormLoading}
      </p>
    );
  if (documents.isError)
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center gap-3 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
      >
        <p>{M.savedFormLoadFailed}</p>
        <Button variant="outline" size="sm" onClick={() => void documents.refetch()}>
          Thử lại
        </Button>
      </div>
    );
  if (!documents.data.length)
    return (
      <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-600">
        {M.savedFormEmpty}
      </p>
    );
  return (
    <Tabs
      key={documents.data.map((document) => document.id).join("|")}
      defaultValue={documents.data[0].id}
      className="min-w-0 space-y-4"
    >
      <TabsList aria-label="Biểu mẫu đã điền" className="h-auto max-w-full flex-wrap justify-start gap-1">
        {documents.data.map((document) => (
          <TabsTrigger
            key={document.id}
            value={document.id}
            className="max-w-full whitespace-normal break-words text-left"
          >
            {document.fileName.replace(/\.docx$/i, "")}
          </TabsTrigger>
        ))}
      </TabsList>
      {documents.data.map((document) => (
        <TabsContent key={document.id} value={document.id}>
          <SavedForm document={document} innovationId={innovationId} />
        </TabsContent>
      ))}
    </Tabs>
  );
}
