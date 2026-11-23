/**
 * Toast messages for unit-level review & voting screens
 * (PartyCellReviewPage, UnitStaffEvaluationsPage, UnitVotingPage, VotingRoomPage,
 * components/evaluation/*). UI_RULES §4: one line, ≤ 60 chars.
 */
export const UNIT_REVIEW_MESSAGES = {
  // Shared loading
  loadPeriodsFailed: "Không thể tải đợt đánh giá",
  loadDepartmentFailed: "Không thể tải thông tin đơn vị",
  loadStaffEvaluationsFailed: "Không thể tải danh sách hồ sơ cán bộ",
  loadPartyEvaluationsFailed: "Không thể tải danh sách hồ sơ Chi bộ",
  loadUnitStaffFailed: "Không thể tải danh sách nhân sự đơn vị",

  // Export
  exportMau03Success: "Xuất Mẫu 03 thành công",
  exportMau03Failed: "Không thể xuất Mẫu 03",
  exportCstdcsSuccess: "Xuất báo cáo CSTĐCS thành công",
  exportCstdcsFailed: "Không thể xuất báo cáo CSTĐCS",

  // Party cell review
  reviewRequiredFields: "Vui lòng nhập đủ các mục nhận xét (Mẫu 03 không được để trống ô nào — không có khuyết điểm thì ghi \"Không\")",
  signatureRequired: "Vui lòng ký xác nhận trước khi gửi nhận xét",
  signatureSaved: "Đã áp chữ ký vào biểu mẫu",
  submitReviewSuccess: "Gửi nhận xét Chi bộ thành công",
  submitReviewFailed: "Không thể gửi nhận xét Chi bộ",
  seedPartyReviewsSuccess: "Điền nhận xét mẫu thành công",
  seedPartyReviewsFailed: "Không thể điền nhận xét mẫu",
  seedStaffSuccess: "Tạo hồ sơ mẫu thành công",
  seedStaffFailed: "Không thể tạo hồ sơ mẫu",

  // Return dossier
  returnReasonRequired: "Vui lòng nhập lý do trả về",
  returnSuccess: "Trả về hồ sơ thành công",
  returnFailed: "Không thể trả về hồ sơ",
  approveSuccess: "Đã duyệt hồ sơ — hồ sơ được đưa vào danh sách bình xét",
  approveFailed: "Không thể duyệt hồ sơ",
  approveBatchNone: "Chưa chọn hồ sơ nào để duyệt",

  // Unit voting (meeting ballot box)
  ballotBoxExpired: "Hòm phiếu đã hết hạn và tự động khóa",
  ballotBoxLocked: "Không thể gửi phiếu vì hòm phiếu đã khóa",
  agreeAllSuccess: "Chọn đồng ý cho tất cả ứng viên thành công",
  submitBallotSuccess: "Gửi phiếu bầu thành công",
  submitBallotFailed: "Không thể gửi phiếu bầu",
  ballotReopened: "Mở lại phiếu bầu thành công",
  openBallotBoxSuccess: "Mở hòm phiếu thành công",
  openBallotBoxFailed: "Không thể mở hòm phiếu",
  closeBallotBoxSuccess: "Khóa hòm phiếu thành công",
  closeBallotBoxFailed: "Không thể đóng hòm phiếu",
  extendBallotBoxSuccess: "Gia hạn hòm phiếu thêm 5 phút thành công",
  simulateVotesSuccess: "Mô phỏng bỏ phiếu thành công",
  simulateVotesFailed: "Không thể mô phỏng bỏ phiếu",
  syncResultsSuccess: "Đồng bộ kết quả bỏ phiếu thành công",

  // Council voting room
  loadSessionsFailed: "Không thể tải danh sách phiên bỏ phiếu",
  loadSessionDetailFailed: "Không thể tải chi tiết phiên bỏ phiếu",
  tallySuccess: "Đóng hòm phiếu và kiểm phiếu thành công",
  publishResultsSuccess: "Công bố kết quả thành công",
  publishResultsFailed: "Không thể công bố kết quả",
  periodNotFound: "Không tìm thấy đợt đánh giá",
  noActivePeriod: "Chưa có đợt đánh giá đang hoạt động",
  createSampleSessionSuccess: "Tạo phiên bỏ phiếu mẫu thành công",
  createSampleSessionFailed: "Không thể tạo phiên bỏ phiếu mẫu",
  sessionTitleRequired: "Vui lòng nhập tiêu đề phiên bỏ phiếu",
  createSessionSuccess: "Tạo phiên bỏ phiếu thành công",
  createSessionFailed: "Không thể tạo phiên bỏ phiếu",
  loadSummaryFailed: "Không thể tải biên bản kiểm phiếu",

  // QR dialog
  copyLinkSuccess: "Sao chép liên kết thành công",
} as const;
