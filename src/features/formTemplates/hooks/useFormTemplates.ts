import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { formTemplateApi } from "../api";
import type { FormFieldConfigRequest } from "@/services/formTemplate.types";

export const templateKeys = {
  all: ["formTemplates"] as const,
  lists: () => [...templateKeys.all, "list"] as const,
  list: (roundId: string) => [...templateKeys.lists(), roundId] as const,
  detail: (id: string) => [...templateKeys.all, "detail", id] as const,
  placeholders: (id: string) => [...templateKeys.all, "placeholders", id] as const,
};

/** GET /api/form-templates?innovationRoundId={id} */
export function useFormTemplates(innovationRoundId: string) {
  return useQuery({
    queryKey: templateKeys.list(innovationRoundId),
    queryFn: async () => {
      const res = await formTemplateApi.getByRound(innovationRoundId);
      return res.data.result;
    },
    enabled: !!innovationRoundId,
  });
}

/** GET /api/form-templates/{id} */
export function useFormTemplate(templateId: string) {
  return useQuery({
    queryKey: templateKeys.detail(templateId),
    queryFn: async () => {
      const res = await formTemplateApi.getById(templateId);
      return res.data.result;
    },
    enabled: !!templateId,
  });
}

/** POST /api/form-templates/upload */
export function useUploadTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      innovationRoundId,
      name,
      file,
    }: {
      innovationRoundId: string;
      name: string;
      file: File;
    }) => formTemplateApi.upload(innovationRoundId, name, file),
    onSuccess: (_, variables) => {
      qc.invalidateQueries({ queryKey: templateKeys.list(variables.innovationRoundId) });
    },
  });
}

/** PUT /api/form-templates/{id}/fields */
export function useConfigureFields() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      templateId,
      fields,
    }: {
      templateId: string;
      fields: FormFieldConfigRequest[];
    }) => formTemplateApi.configureFields(templateId, fields),
    onSuccess: (_, variables) => {
      qc.invalidateQueries({ queryKey: templateKeys.detail(variables.templateId) });
      // We also invalidate lists just in case
      qc.invalidateQueries({ queryKey: templateKeys.lists() });
    },
  });
}

/** POST /api/form-templates/{id}/activate */
export function useActivateTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (templateId: string) => formTemplateApi.activate(templateId),
    onSuccess: (_, templateId) => {
      qc.invalidateQueries({ queryKey: templateKeys.detail(templateId) });
      qc.invalidateQueries({ queryKey: templateKeys.lists() });
    },
  });
}

/** GET /api/form-templates/{id}/placeholders */
export function useRescanPlaceholders(templateId: string, enabled = false) {
  return useQuery({
    queryKey: templateKeys.placeholders(templateId),
    queryFn: async () => {
      const res = await formTemplateApi.rescanPlaceholders(templateId);
      return res.data.result;
    },
    enabled: !!templateId && enabled,
  });
}

/** DELETE /api/form-templates/{id} */
export function useDeleteTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (templateId: string) => formTemplateApi.delete(templateId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: templateKeys.lists() });
    },
  });
}
