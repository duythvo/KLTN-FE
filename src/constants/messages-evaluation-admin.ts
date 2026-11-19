/**
 * Thông báo (toast) cho các trang quản trị đợt đánh giá, quy trình,
 * nhập xếp loại tháng và tra cứu điều kiện thi đua (UI_RULES §4).
 */
export const EVALUATION_ADMIN_MESSAGES = {
  // Đợt đánh giá
  loadPeriodsFailed: "Không thể tải danh sách đợt đánh giá",
  createPeriodSuccess: "Đã tạo bản nháp đợt đánh giá. Kiểm tra mốc thời gian rồi bấm \"Mở đợt\"",
  createPeriodFailed: "Không thể tạo đợt đánh giá",
  periodRequiredFields: "Vui lòng nhập năm học và tên đợt",
  endBeforeStart: "Ngày kết thúc phải sau ngày bắt đầu",
  closePeriodSuccess: "Đóng đợt đánh giá thành công",
  openPeriodSuccess: "Mở đợt đánh giá thành công",
  updatePeriodStatusFailed: "Không thể cập nhật trạng thái đợt",
  saveDeadlinesSuccess: "Lưu mốc thời gian thành công",
  saveDeadlinesFailed: "Không thể lưu mốc thời gian",

  // Giai đoạn
  updateStageSuccess: "Cập nhật giai đoạn thành công",
  updateStageFailed: "Không thể cập nhật giai đoạn",
  endStageSuccess: "Chuyển giai đoạn thành công",
  endStageFailed: "Không thể chuyển giai đoạn",

  // Nhập xếp loại tháng
  invalidRatingFile: "Chỉ chấp nhận file .xlsx, .xls hoặc .csv",
  ratingFileRequired: "Vui lòng chọn file Excel",
  periodRequired: "Vui lòng chọn đợt đánh giá",
  importRatingsSuccess: (count: number) => `Nhập xếp loại ${count} cán bộ thành công`,
  importRatingsPartial: (success: number, errors: number) =>
    `Đã nhập ${success} dòng, ${errors} dòng lỗi`,
  importRatingsFailed: "Không thể nhập dữ liệu xếp loại",

  // Điều kiện thi đua cá nhân
  loadEligibilityFailed: "Không thể tải dữ liệu điều kiện thi đua",
} as const;
