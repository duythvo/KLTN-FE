import { useState } from "react";
import { isCompiledEngine } from "@/services/formTemplate.types";
import { useForm, FormProvider, Controller } from "react-hook-form";
import { Loader2, Download, Save, FileUp, ImageIcon, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useFormTemplate } from "@/features/formTemplates/hooks/useFormTemplates";
import {
  useGenerateDocument,
  useDocumentInstance,
  useUpdateInstance,
  downloadDocument,
  downloadInstance,
} from "@/features/documents/hooks/useDocuments";
import { toast } from "sonner";
import { RepeatingTableField } from "./RepeatingTableField";
import { Badge } from "@/components/ui/badge";
import type { FormFieldResponse } from "@/services/formTemplate.types";
import { MarkerTemplateForm } from "@/features/formTemplates/components/MarkerTemplateForm";
import { useQuery } from "@tanstack/react-query";
import { useOptionalAuth } from "@/context/AuthContext";
import { innovationApi } from "@/features/innovations/api";

// ─── Types ───────────────────────────────────────────────────────────────────

interface DynamicFormProps {
  innovationId: string;
  templateId: string;
  /** If provided, the form loads saved data for re-editing */
  instanceId?: string;
}

// ─── Helper: build default values from field definitions ─────────────────────

function buildDefaultValues(
  fields: FormFieldResponse[]
): Record<string, unknown> {
  const defaults: Record<string, unknown> = {};
  for (const field of fields) {
    switch (field.fieldType) {
      case "TABLE":
        defaults[field.fieldKey] = [];
        break;
      case "NUMBER":
        defaults[field.fieldKey] = field.defaultValue
          ? Number(field.defaultValue)
          : "";
        break;
      case "IMAGE":
      case "FILE":
        defaults[field.fieldKey] = null;
        break;
      default:
        defaults[field.fieldKey] = field.defaultValue ?? "";
    }
  }
  return defaults;
}

// ─── Image Preview Component ─────────────────────────────────────────────────

function ImagePreview({
  file,
  onClear,
}: {
  file: File | null;
  onClear: () => void;
}) {
  if (!file) return null;

  const previewUrl = URL.createObjectURL(file);

  return (
    <div className="relative mt-2 inline-block">
      <img
        src={previewUrl}
        alt="Preview"
        className="h-24 w-auto rounded-lg border border-gray-200 object-cover shadow-sm"
        onLoad={() => URL.revokeObjectURL(previewUrl)}
      />
      <button
        type="button"
        onClick={onClear}
        className="absolute -top-2 -right-2 rounded-full bg-red-500 p-0.5 text-white shadow-sm hover:bg-red-600"
      >
        <X className="h-3 w-3" />
      </button>
    </div>
  );
}

// ─── Main Component ──────────────────────────────────────────────────────────

export function DynamicForm({
  innovationId,
  templateId,
  instanceId,
}: DynamicFormProps) {
  const { data: template, isLoading: loadingTemplate } =
    useFormTemplate(templateId);
  const { mutate: generateDocument, isPending: isGenerating } =
    useGenerateDocument();
  const { mutate: updateInstance, isPending: isUpdating } = useUpdateInstance();
  const { data: savedInstance } = useDocumentInstance(instanceId ?? "");

  const user = useOptionalAuth()?.user;
  const { data: innovationRes } = useQuery({
    queryKey: ["innovation-workspace", innovationId],
    queryFn: () => innovationApi.getById(innovationId),
    enabled: !!innovationId,
  });
  const innovation = innovationRes?.data?.result;

  const [generatedDocId, setGeneratedDocId] = useState<string | null>(null);
  const [imageFiles, setImageFiles] = useState<Record<string, File | null>>({});

  const isEditMode = !!instanceId && !!savedInstance;

  // Build default values from template fields and/or saved data
  const defaultValues = (() => {
    if (!template?.fields) return {};
    const defaults = buildDefaultValues(template.fields);

    // If editing, merge saved form data
    if (savedInstance?.formDataJson) {
      try {
        const saved = JSON.parse(savedInstance.formDataJson);
        return { ...defaults, ...saved };
      } catch {
        console.error("Failed to parse saved form data");
      }
    }
    return defaults;
  })();

  const methods = useForm({
    defaultValues,
  });

  const { handleSubmit, register, control, reset } = methods;

  // Reset form when saved data loads
  if (savedInstance?.formDataJson && !methods.formState.isDirty) {
    try {
      const saved = JSON.parse(savedInstance.formDataJson);
      reset({ ...defaultValues, ...saved });
    } catch {
      /* already handled above */
    }
  }

  if (loadingTemplate) {
    return (
      <div className="text-center py-8">
        <Loader2 className="h-6 w-6 animate-spin text-[#21409A] mx-auto mb-2" />
        <p className="text-sm text-gray-500">Đang tải biểu mẫu...</p>
      </div>
    );
  }

  if (!template || !template.fields) {
    return (
      <div className="text-center py-8 text-red-500">
        Không tìm thấy thông tin biểu mẫu
      </div>
    );
  }

  if (isCompiledEngine(template.engineVersion) && template.version) {
    return <MarkerTemplateForm key={template.version.id} fields={template.version.fieldsV2Json ?? []} initialValues={defaultValues} prefill={{ user, innovation }} onSubmit={values => new Promise<void>((resolve, reject) => {
      generateDocument({innovationId,formTemplateId:templateId,templateVersionId:template.version!.id,formData:values},{onSuccess:res=>{setGeneratedDocId(res.data.result);void downloadDocument(res.data.result,template.originalFileName);resolve();},onError:reject});
    })} />;
  }

  // ─── Submit handler ────────────────────────────────────────────────────────

  const onSubmit = (data: Record<string, unknown>) => {
    // Build FormData for multipart upload (needed for IMAGE fields)
    const payload = new FormData();

    // Separate image files from regular data
    const jsonData: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(data)) {
      if (imageFiles[key]) {
        payload.append(key, imageFiles[key]!);
      } else {
        jsonData[key] = value;
      }
    }
    payload.append("data", JSON.stringify(jsonData));

    if (isEditMode && instanceId) {
      // Update existing instance (creates new version)
      updateInstance(
        { instanceId, formData: payload },
        {
          onSuccess: (res) => {
            toast.success("Tạo phiên bản mới thành công!");
            setGeneratedDocId(res.data.result.id);
          },
          onError: () => toast.error("Lỗi khi cập nhật tài liệu"),
        }
      );
    } else {
      // Create new instance via the existing generate endpoint
      generateDocument(
        {
          innovationId,
          formTemplateId: templateId,
          formData: jsonData,
        },
        {
          onSuccess: (res) => {
            toast.success("Tạo tài liệu thành công!");
            setGeneratedDocId(res.data.result);
          },
          onError: () => toast.error("Lỗi khi tạo tài liệu"),
        }
      );
    }
  };

  // ─── Download handler ──────────────────────────────────────────────────────

  const handleDownload = () => {
    if (generatedDocId) {
      if (isEditMode) {
        downloadInstance(generatedDocId, "docx", template.originalFileName);
      } else {
        downloadDocument(generatedDocId, template.originalFileName);
      }
    }
  };

  // ─── Field renderer per type ───────────────────────────────────────────────

  const renderField = (field: FormFieldResponse) => {
    switch (field.fieldType) {
      case "TEXTAREA":
      case "LONG_TEXT":
      case "RICH_TEXT":
        return (
          <Textarea
            {...register(field.fieldKey, { required: field.required })}
            placeholder={field.description || field.label}
            defaultValue={field.defaultValue}
            rows={4}
          />
        );

      case "SELECT":
      case "DROPDOWN":
      case "RADIO": {
        let options: { value: string; label: string }[] = [];
        try {
          if (field.options) options = JSON.parse(field.options);
        } catch {
          console.error("Invalid JSON for options in field", field.fieldKey);
        }
        return (
          <Controller
            control={control}
            name={field.fieldKey}
            rules={{ required: field.required }}
            render={({ field: { onChange, value } }) => (
              <Select value={value as string} onValueChange={onChange}>
                <SelectTrigger>
                  <SelectValue placeholder="Chọn một giá trị" />
                </SelectTrigger>
                <SelectContent>
                  {options.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        );
      }

      case "DATE":
        return (
          <Input
            type="date"
            {...register(field.fieldKey, { required: field.required })}
            defaultValue={field.defaultValue}
          />
        );

      case "NUMBER":
        return (
          <Input
            type="number"
            {...register(field.fieldKey, { required: field.required })}
            placeholder={field.description || field.label}
            defaultValue={field.defaultValue}
          />
        );

      case "IMAGE":
      case "FILE":
        return (
          <Controller
            control={control}
            name={field.fieldKey}
            rules={{ required: field.required }}
            render={({ field: { onChange } }) => (
              <div>
                <div className="flex items-center gap-3">
                  <label className="cursor-pointer inline-flex items-center gap-2 rounded-lg border border-dashed border-gray-300 bg-gray-50 px-4 py-3 text-sm text-gray-600 hover:bg-gray-100 hover:border-gray-400 transition-colors">
                    {field.fieldType === "IMAGE" ? (
                      <ImageIcon className="h-4 w-4 text-gray-400" />
                    ) : (
                      <FileUp className="h-4 w-4 text-gray-400" />
                    )}
                    <span>
                      {imageFiles[field.fieldKey]
                        ? imageFiles[field.fieldKey]!.name
                        : "Chọn file..."}
                    </span>
                    <input
                      type="file"
                      accept={
                        field.fieldType === "IMAGE" ? "image/*" : undefined
                      }
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0] ?? null;
                        setImageFiles((prev) => ({
                          ...prev,
                          [field.fieldKey]: file,
                        }));
                        onChange(file);
                      }}
                    />
                  </label>
                </div>
                {field.fieldType === "IMAGE" && (
                  <ImagePreview
                    file={imageFiles[field.fieldKey] ?? null}
                    onClear={() => {
                      setImageFiles((prev) => ({
                        ...prev,
                        [field.fieldKey]: null,
                      }));
                      onChange(null);
                    }}
                  />
                )}
              </div>
            )}
          />
        );

      case "TABLE": {
        let columns: { key: string; label: string; type: string }[] = [];
        try {
          if (field.tableColumns) columns = JSON.parse(field.tableColumns);
        } catch {
          console.error(
            "Invalid JSON for table columns in field",
            field.fieldKey
          );
        }

        if (columns.length === 0) {
          return (
            <p className="text-sm text-amber-600 bg-amber-50 p-3 rounded-lg border border-amber-200">
              Chưa cấu hình cột cho bảng này. Vui lòng liên hệ quản trị viên.
            </p>
          );
        }

        return (
          <RepeatingTableField columns={columns} fieldName={field.fieldKey} />
        );
      }

      case "CHECKBOX":
        return (
          <div className="flex items-center space-x-2">
            <input
              type="checkbox"
              {...register(field.fieldKey)}
              className="h-4 w-4 rounded border-gray-300 text-[#21409A] focus:ring-[#21409A]"
            />
            <span className="text-sm text-gray-600">
              {field.description || field.label}
            </span>
          </div>
        );

      default:
        // TEXT
        return (
          <Input
            type="text"
            {...register(field.fieldKey, { required: field.required })}
            placeholder={field.description || field.label}
            defaultValue={field.defaultValue}
            maxLength={field.maxLength ?? undefined}
          />
        );
    }
  };

  // ─── Render ────────────────────────────────────────────────────────────────

  const isPending = isGenerating || isUpdating;

  return (
    <div className="space-y-6 bg-white p-6 rounded-xl border shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-medium text-gray-900">
            {isEditMode ? "Chỉnh sửa biểu mẫu" : "Điền biểu mẫu"}:{" "}
            {template.name}
          </h3>
          <p className="text-sm text-gray-500">
            Vui lòng điền đầy đủ các thông tin bắt buộc (*).
          </p>
        </div>
        {isEditMode && savedInstance && (
          <Badge className="bg-amber-100 text-amber-700 hover:bg-amber-100">
            Phiên bản {savedInstance.version}
          </Badge>
        )}
      </div>

      <FormProvider {...methods}>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          {template.fields
            .sort((a, b) => a.orderIndex - b.orderIndex)
            .map((field) => (
              <div key={field.id} className="space-y-1.5">
                <Label className="font-medium text-sm">
                  {field.label}{" "}
                  {field.required && (
                    <span className="text-red-500">*</span>
                  )}
                </Label>
                {renderField(field)}
                {field.description && field.fieldType !== "CHECKBOX" && (
                  <p className="text-xs text-gray-400 mt-0.5">
                    {field.description}
                  </p>
                )}
                {field.maxLength && (
                  <p className="text-xs text-gray-400">
                    Tối đa {field.maxLength} ký tự
                  </p>
                )}
              </div>
            ))}

          <div className="pt-4 flex items-center gap-3 border-t">
            <Button
              type="submit"
              disabled={isPending}
              className="bg-[#21409A] text-white hover:bg-[#21409A]/90"
            >
              {isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              <Save className="mr-2 h-4 w-4" />
              {isEditMode ? "Tạo phiên bản mới" : "Lưu & Tạo file"}
            </Button>

            {generatedDocId && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleDownload}
                  className="text-green-700 border-green-200 bg-green-50 hover:bg-green-100"
                >
                  <Download className="mr-2 h-4 w-4" />
                  Tải file Word
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => downloadInstance(generatedDocId, "pdf", "Tai_lieu.pdf")}
                  className="text-red-700 border-red-200 bg-red-50 hover:bg-red-100"
                >
                  <Download className="mr-2 h-4 w-4" />
                  Tải file PDF
                </Button>
              </>
            )}
          </div>
        </form>
      </FormProvider>
    </div>
  );
}
