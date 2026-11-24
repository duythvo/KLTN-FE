/**
 * TẠM (2026-11-24): cấp Trường chỉ Duyệt / Không duyệt từng hồ sơ khoa rồi TC-HC ghi nhận quyết định.
 * Ẩn thẩm định chi tiết, họp Hội đồng trường, trần 20%. Bật lại đủ bước: false (đồng bộ với backend SchoolReviewService.SIMPLE_SCHOOL).
 */
export const SIMPLE_SCHOOL = true;

/**
 * deploy_v6 (2026-11-25): không còn cấp Trường; bỏ bước trưởng đơn vị duyệt / trả về (nộp là vào danh sách bình xét,
 * quản lý + Đảng viên vào sau khi chi bộ nhận xét); khoa ký nộp bộ hồ sơ là hoàn tất. Đồng bộ backend
 * SchoolReviewService.NO_SCHOOL, PersonalEvaluationServiceImpl.AUTO_APPROVE.
 */
export const NO_SCHOOL = true;

/**
 * TẠM (2026-11-25): khoa nạp điểm tháng là có hiệu lực ngay (không gửi TC-HC duyệt), nạp lại ghi đè được đến khi khoa nộp
 * hồ sơ lên Trường. Bật lại luồng TC-HC duyệt: false (đồng bộ backend MonthlyRatingServiceImpl.UNIT_DIRECT_PUBLISH).
 */
export const UNIT_DIRECT_RATINGS = true;
