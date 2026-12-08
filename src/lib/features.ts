/**
 * Cờ bật / tắt phân hệ.
 * 2026-12: phân hệ Đánh giá & Thi đua viên chức tạm ngưng — code giữ nguyên, chỉ ẩn khỏi giao diện và chặn đường dẫn.
 * Bật lại: đặt VITE_FEATURE_EVALUATION=true lúc build (và ees.enabled=true ở BE).
 */
export const EVALUATION_ENABLED = import.meta.env.VITE_FEATURE_EVALUATION === "true";
