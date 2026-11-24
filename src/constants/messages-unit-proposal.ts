// Thông báo (toast) cho trang Đánh giá & Bình xét thi đua cấp đơn vị
// (UnitEvaluationProposalMasterPage). Mỗi câu 1 dòng, ≤ 60 ký tự.
export const UNIT_PROPOSAL_MESSAGES = {
  // Tải dữ liệu
  loadPeriodsFailed: "Không thể tải đợt đánh giá",
  loadDepartmentFailed: "Không thể tải thông tin đơn vị",
  loadDataFailed: "Không thể tải hồ sơ đánh giá đơn vị",

  // Tệp đính kèm
  fileTooLarge: "Tệp vượt quá dung lượng tối đa 10MB",
  attachFileSuccess: "Đính kèm tệp thành công",

  // Dữ liệu thử nghiệm
  seedStaffSuccess: "Tạo dữ liệu viên chức thành công",
  seedStaffFailed: "Không thể tạo dữ liệu viên chức",
  seedPartySuccess: "Điền nhận xét Chi bộ thành công",
  seedPartyFailed: "Không thể điền nhận xét Chi bộ",
  seedVotesSuccess: "Điền kết quả bỏ phiếu thành công",
  seedVotesFailed: "Không thể điền kết quả bỏ phiếu",

  // Phiên họp & bỏ phiếu
  selectPeriodDeptFirst: "Chọn đợt và đơn vị trước khi mở cuộc họp",
  meetingStarted: "Mở phòng bỏ phiếu thành công",
  meetingClosed: "Khóa hòm phiếu thành công",
  agreeAllSuccess: "Đồng ý toàn bộ mức tự nhận thành công",
  autoFillVotesSuccess: "Điền kết quả biểu quyết thành công",

  // Import / export
  excelInvalidStructure: "Không thể nhận dạng cấu trúc file Mẫu 04",
  excelNoRows: "File Excel không có dữ liệu viên chức",
  importExcelSuccess: "Nhập Excel Mẫu 04 thành công",
  importExcelFailed: "Không thể đọc file Excel",
  zipStarting: "Đang đóng gói hồ sơ ZIP...",
  zipSuccess: "Tải gói hồ sơ ZIP thành công",
  zipFailed: "Không thể đóng gói hồ sơ ZIP",
  exportCollectiveSuccess: "Xuất báo cáo thành tích tập thể thành công",
  exportCollectiveFailed: "Không thể xuất báo cáo thành tích tập thể",
  exportToTrinhSuccess: "Xuất Tờ trình thành công",
  exportToTrinhFailed: "Không thể xuất Tờ trình",
  exportMau05Success: "Xuất Biên bản Mẫu 05 thành công",
  exportMau05Failed: "Không thể xuất Biên bản Mẫu 05",
  exportBienBan02Success: "Xuất Biên bản họp thi đua thành công",
  exportBienBan02Failed: "Không thể xuất Biên bản họp thi đua",
  exportMau07Success: "Xuất Phiếu đánh giá Mẫu 07 thành công",
  exportMau07Failed: "Không thể xuất Phiếu đánh giá Mẫu 07",
  exportMau04Success: "Xuất Excel Mẫu 04 thành công",
  exportMau03Success: "Xuất Excel Mẫu 03 thành công",
  exportMau06Success: "Xuất Báo cáo CSTĐCS Mẫu 06 thành công",
  exportMau06Failed: "Không thể xuất Báo cáo CSTĐCS Mẫu 06",
  downloadBallotSuccess: "Tải mẫu phiếu bình xét thành công",

  // Quy trình
  stepLocked: "Hoàn thành bước trước để mở khóa bước này",
  attendeeMissing: "Nhập số đại biểu tham dự cuộc họp",
  noNominations: "Chưa có danh sách nhân sự để bình xét",
  voteExceeded: (name: string) => `Số phiếu của ${name} vượt sĩ số có mặt`,
  step1Done: "Lưu kết quả bình xét cá nhân thành công",
  step2Done: "Lưu kết quả đánh giá tập thể thành công",
  ratingRequired: "Chọn mức xếp loại chất lượng đơn vị",
  ratingCappedExcellent: "Đơn vị có kỷ luật, không thể xếp loại Xuất sắc",
  ratingCappedLdxs: "Đơn vị có kỷ luật, không thể đề xuất Tập thể LĐXS",

  // Lưu / nộp
  saveDraftSuccess: "Lưu hồ sơ thành công",
  saveDraftFailed: "Không thể lưu hồ sơ",
  secretarySaved: "Lưu hồ sơ chờ Trưởng khoa duyệt thành công",
  ceilingNeedsExplanation: "Vượt trần CSTĐCS: cần nhập giải trình đặc cách",
  submitExceptionSuccess: "Nộp hồ sơ kèm giải trình đặc cách thành công",
  submitSuccess: "Đã ký và hoàn tất hồ sơ đơn vị",
  submitFailed: "Không thể nộp hồ sơ",
  signatureSaved: "Đã áp chữ ký vào biểu mẫu",
} as const;
