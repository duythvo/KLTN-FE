import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { duplicateCheckApi } from "./api";

const errorMessage = (e: unknown) =>
  (e as { response?: { data?: { message?: string } } })?.response?.data?.message ?? "AI tạm thời không phản hồi.";

/** Nút "AI kiểm tra trùng" cho bản nháp. prepare: lưu nháp trước (wizard) — trả id sáng kiến, undefined thì dừng. */
export function useDraftCheck(prepare: () => Promise<string | undefined>) {
  return useMutation({
    mutationFn: async () => {
      const id = await prepare();
      return id ? { id, ...(await duplicateCheckApi.checkDraft(id)) } : null;
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
}

