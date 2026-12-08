import { toast } from "sonner";
import { duplicateCheckApi } from "./api";

/** Sau khi nộp / sửa sáng kiến đã nộp: báo AI sắp kiểm tra trùng (chỉ khi chức năng đang bật). Lỗi thì bỏ qua. */
export function notifyAiCheck(innovationId: string) {
  duplicateCheckApi.get(innovationId)
    .then((v) => v.enabled && toast.info("AI sẽ kiểm tra trùng trong khoảng 15 giây", {
      description: "Kết quả hiện ở tab Tổng quan của sáng kiến. Kết quả chỉ mang tính tham khảo.",
    }))
    .catch(() => undefined);
}
