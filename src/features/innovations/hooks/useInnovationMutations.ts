import { useMutation, useQueryClient } from "@tanstack/react-query";
import { innovationApi } from "../api";
import { innovationKeys } from "./useMyInnovations";
import type { InnovationCreateRequest } from "@/services/innovation.types";

/**
 * Hook mutation tạo sáng kiến mới.
 * Thành công: làm mới cache danh sách sáng kiến.
 * Gọi POST /api/innovations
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
 * Hook mutation cập nhật sáng kiến.
 * Gọi PUT /api/innovations/{id}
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
 * Hook mutation nộp sáng kiến (DRAFT → SUBMITTED).
 * Gọi POST /api/innovations/{id}/submit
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
 * Hook mutation xóa sáng kiến.
 * Gọi DELETE /api/innovations/{id}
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
