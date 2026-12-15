import { useMutation, useQueryClient } from "@tanstack/react-query";
import { innovationApi } from "../api";
import { innovationKeys } from "./useMyInnovations";
import type { InnovationCreateRequest } from "@/services/innovation.types";

/**
 * Mutation hook for creating a new innovation.
 * On success: invalidates the innovations list cache.
 * Connected to POST /api/innovations
 */
export function useCreateInnovation() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (body: InnovationCreateRequest) => innovationApi.create(body),
    onSuccess: (_data, body) => {
      qc.invalidateQueries({ queryKey: innovationKeys.lists() });
      if (body.action === "SUBMIT") qc.invalidateQueries({ queryKey: innovationKeys.statistics() });
    },
  });
}

/**
 * Mutation hook for updating an existing innovation.
 * Connected to PUT /api/innovations/{id}
 */
export function useUpdateInnovation(id: string) {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (body: InnovationCreateRequest) => innovationApi.update(id, body),
    onSuccess: (_data, body) => {
      qc.invalidateQueries({ queryKey: innovationKeys.lists() });
      qc.invalidateQueries({ queryKey: innovationKeys.detail(id) });
      qc.invalidateQueries({ queryKey: ["innovation-workspace", id] });
      // đổi đồng tác giả thì BE tạo lại file biểu mẫu → tải lại danh sách văn bản + lịch sử
      qc.invalidateQueries({ queryKey: ["innovation-documents", id] });
      qc.invalidateQueries({ queryKey: ["innovation-history", id] });
      if (body.action === "SUBMIT") qc.invalidateQueries({ queryKey: innovationKeys.statistics() });
    },
  });
}

/**
 * Mutation hook for submitting an innovation (DRAFT → SUBMITTED).
 * Connected to POST /api/innovations/{id}/submit
 */
export function useSubmitInnovation() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => innovationApi.submit(id),
    onSuccess: (_data, id) => {
      qc.invalidateQueries({ queryKey: innovationKeys.lists() });
      qc.invalidateQueries({ queryKey: innovationKeys.detail(id) });
      qc.invalidateQueries({ queryKey: innovationKeys.statistics() });
    },
  });
}

/**
 * Mutation hook for deleting an innovation.
 * Connected to DELETE /api/innovations/{id}
 */
export function useDeleteInnovation() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => innovationApi.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: innovationKeys.lists() });
      qc.invalidateQueries({ queryKey: innovationKeys.statistics() });
    },
  });
}
