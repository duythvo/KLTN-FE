import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { formTemplateApi } from "../api";

/** Bộ tạo query key cho biểu mẫu. */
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

/** GET /api/form-templates/library */
export function useLibraryTemplates() {
  return useQuery({
    queryKey: [...templateKeys.all, "library"] as const,
    queryFn: async () => {
      const res = await formTemplateApi.getLibraryTemplates();
      return res.data.result;
    },
  });
}

/** PUT /api/form-templates/{id}/toggle-library */
export function useToggleLibraryTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ templateId, isLibrary }: { templateId: string; isLibrary: boolean }) =>
      formTemplateApi.toggleLibrary(templateId, isLibrary),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: templateKeys.all });
    },
  });
}

/** POST /api/form-templates/{id}/clone-to-round/{targetRoundId} */
export function useCloneTemplateToRound() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ templateId, targetRoundId }: { templateId: string; targetRoundId: string }) =>
      formTemplateApi.cloneToRound(templateId, targetRoundId),
    onSuccess: (_, variables) => {
      qc.invalidateQueries({ queryKey: templateKeys.list(variables.targetRoundId) });
      qc.invalidateQueries({ queryKey: [...templateKeys.all, "library"] });
    },
  });
}

/** POST /api/form-templates/{id}/clone (sang đợt hoặc nhân bản trong thư viện) */
export function useCloneTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ templateId, targetRoundId }: { templateId: string; targetRoundId?: string | null }) =>
      formTemplateApi.clone(templateId, targetRoundId),
    onSuccess: (_, variables) => {
      if (variables.targetRoundId) {
        qc.invalidateQueries({ queryKey: templateKeys.list(variables.targetRoundId) });
      }
      qc.invalidateQueries({ queryKey: [...templateKeys.all, "library"] });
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

/** DELETE /api/form-templates/{id} */
export function useDeleteTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (target: string | { templateId: string; roundId: string }) =>
      typeof target === "string"
        ? formTemplateApi.delete(target)
        : formTemplateApi.removeFromRound(target.templateId, target.roundId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: templateKeys.all });
    },
  });
}
