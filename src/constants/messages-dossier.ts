/**
 * Thông báo (toast) cho trang Kê khai & Tự đánh giá cá nhân.
 * Quy tắc: 1 dòng, ≤ 60 ký tự, "<Động từ> <đối tượng> thành công" / "Không thể <động từ> <đối tượng>".
 */
export const DOSSIER_MESSAGES = {
  // Tải dữ liệu
  loadPeriodsFailed: "Không thể tải đợt đánh giá",
  loadDossierFailed: "Không thể tải hồ sơ tự đánh giá",

  // Lịch sử các năm
  academicYearRequired: "Vui lòng nhập năm học",
  addPastYearSuccess: "Thêm bản ghi năm học thành công",
  syncHistorySuccess: "Đồng bộ lịch sử sang Báo cáo CSTĐCS thành công",

  // Xuất Word
  exportFormSuccess: "Xuất phiếu đánh giá thành công",
  exportFormFailed: "Không thể xuất phiếu đánh giá",
  exportCstdcsSuccess: "Xuất Báo cáo CSTĐCS thành công",
  exportCstdcsFailed: "Không thể xuất Báo cáo CSTĐCS",

  // Xếp loại & danh hiệu
  disciplineBlocksExcellent: "Có kỷ luật, không thể tự xếp loại Xuất sắc",
  titleResetToNone: "Mức xếp loại này không được đăng ký danh hiệu",
  titleDowngradedToLdtt: "Đã chuyển danh hiệu từ CSTĐCS sang LĐTT",
  ldttIneligible: "Không đủ điều kiện đăng ký Lao động tiên tiến",
  cstdcsIneligible: "Không đủ điều kiện đăng ký CSTĐCS",

  // Lưu / nộp
  saveDraftSuccess: "Lưu bản nháp thành công",
  saveDraftFailed: "Không thể lưu bản nháp",
  strengthsRequired: "Vui lòng nhập ưu điểm",
  deadlinePassed: "Đã hết hạn nộp hồ sơ tự đánh giá",
  signatureRequired: "Vui lòng ký tên trước khi nộp hồ sơ",
  submitSuccessParty: "Nộp hồ sơ thành công, đã chuyển đến Chi bộ",
  submitSuccess: "Nộp hồ sơ thành công, hồ sơ đã vào danh sách bình xét của đơn vị",
  submitFailed: "Không thể nộp hồ sơ",
  signatureSaved: "Đã áp chữ ký vào biểu mẫu",

  // Công cụ kiểm thử
  fillLecturerSampleSuccess: "Điền dữ liệu mẫu Giảng viên thành công",
  fillPartySampleSuccess: "Điền dữ liệu mẫu Đảng viên thành công",
  fillManagerSampleSuccess: "Điền dữ liệu mẫu Cán bộ quản lý thành công",
  resetDraftSuccess: "Mở khóa hồ sơ về nháp thành công",
  resetDraftFailed: "Không thể mở khóa hồ sơ",
  seedDepartmentSuccess: "Tạo dữ liệu Khoa thành công",
  seedDepartmentFailed: "Không thể tạo dữ liệu Khoa",
} as const;
