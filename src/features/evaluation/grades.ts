import type { MonthlyRatingGrade } from "@/services/evaluation.types";

/** Tháng bị tính là "từ loại B trở xuống" khi xét CSTĐCS (CV 882 tr.5); nghỉ thai sản không bị tính. */
export const BELOW_A: MonthlyRatingGrade[] = ["B", "C", "D", "NGHI_OM", "KHONG_XEP_LOAI"];
