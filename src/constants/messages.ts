/** Thông báo dùng trong các màn hình hội đồng. */
export const COUNCIL_MESSAGES = {
  resultSaved: "Đã xác nhận kết quả theo điểm trung bình.",
  published: "Đã công bố sáng kiến.",
  resultFailed: "Không thể cập nhật kết quả. Hãy tải lại và kiểm tra trạng thái hội đồng.",
  nameRequired: "Nhập tên hội đồng",
  startRequired: "Chọn ngày bắt đầu",
  endRequired: "Chọn ngày kết thúc",
  roundRequired: "Vui lòng chọn đợt sáng kiến áp dụng",
  departmentRequired: "Vui lòng chọn Khoa / Đơn vị thẩm định",
  chairRequired: "Vui lòng chọn Chủ tịch Hội đồng",
  secretaryRequired: "Vui lòng chọn Thư ký Hội đồng",
  duplicateLeader: "Chủ tịch và Thư ký không được là cùng một người",
  memberRequired: "Hội đồng phải có ít nhất 1 Ủy viên",
  invalidDateOrder: "Ngày bắt đầu không được sau ngày kết thúc làm việc",
  duplicateMember: "Một nhân sự không thể đảm nhiệm nhiều vai trò hoặc được chọn lặp lại trong cùng hội đồng",
  created: "Đã tạo hội đồng.",
  createFailed: "Không thể tạo hội đồng. Kiểm tra lịch chấm và thành viên, rồi thử lại.",
} as const;

/** Thông báo dùng trong các màn hình biểu mẫu. */
export const TEMPLATE_MESSAGES = {
  savedFormEmpty: "Chưa có nội dung form đã lưu.",
  savedFormLoading: "Đang tải nội dung form…",
  savedFormUnavailable: "Tài liệu này chưa có dữ liệu form. Bạn có thể xem file trong mục Tài liệu.",
  savedFormLoadFailed: "Không thể tải nội dung form đã lưu. Vui lòng thử lại.",
  draftStorageFailed: "Không đủ bộ nhớ trình duyệt để lưu nháp. Bạn vẫn có thể nộp form.",
  formSubmitFailed: "Không nộp được form. Kiểm tra các ô nhập và thử lại.",
  wordDownloadFailed: "Không tải được Word. Dữ liệu đã lưu; hãy thử tải lại.",
  pdfDownloadFailed: "Không tải được PDF. Bạn vẫn có thể tải file Word.",
  pdfPopupBlocked: "Trình duyệt đang chặn tab mới. Hãy cho phép cửa sổ bật lên rồi bấm Xem PDF.",
  pdfViewFailed: "Không mở được PDF. Vui lòng thử lại hoặc tải file Word.",
  added: "Thêm biểu mẫu thành công",
  copied: "Nhân bản biểu mẫu thành công",
  deleted: "Xóa biểu mẫu thành công",
  librarySaved: "Lưu vào thư viện thành công",
  libraryRemoved: "Gỡ khỏi thư viện thành công",
  addFailed: "Không thể thêm biểu mẫu",
  copyFailed: "Không thể nhân bản biểu mẫu",
  deleteFailed: "Không thể xóa biểu mẫu",
  libraryFailed: "Không thể cập nhật thư viện",
  loadFailed: "Không thể tải biểu mẫu. Vui lòng thử lại.",
  draftRequired: "Chỉ được thay đổi biểu mẫu của đợt Nháp.",
  templateAdditionNotAllowed: "Chỉ thêm mẫu vào đợt Nháp hoặc Đang hoạt động.",
  templateChangeNotAllowed: "Chỉ sửa hoặc xóa mẫu của đợt Nháp hoặc Đang hoạt động.",
  templateRoundMismatch: "Mẫu không thuộc đợt đã chọn. Vui lòng mở lại mẫu từ danh sách của đợt.",
  roundRequired: "Chọn đợt sáng kiến trước khi thêm mẫu.",
  fileRequired: "Chỉ nhận file .docx; hãy lưu lại bằng Word.",
  typeRequired: "Nhập tên loại biểu mẫu trước khi lưu.",
  emptyLibrary: "Chưa có mẫu trong thư viện.",
  emptyRound: "Chưa có mẫu trong đợt này.",
  noMatches: "Không có mẫu phù hợp.",
  inherited: (count: number) => `Thêm ${count} biểu mẫu thành công`,
  inheritPartial: (count: number, total: number) => `Đã thêm ${count}/${total} mẫu. Thử lại các mẫu còn lỗi.`,
} as const;

/**
 * Hệ thống hằng số thông báo chuẩn (UI Messages)
 * Tuân thủ quy tắc: UI_RULES.md - Mục 4: Thông báo (toast, confirm, lỗi)
 * - Toast: tối đa 1 dòng, <= 60 ký tự
 * - Mẫu: "<Động từ> <đối tượng> thành công" / "Không thể <động từ> <đối tượng>"
 * - Confirm Dialog: Tiêu đề <= 6 từ, nội dung 1 câu, nút "Hủy" và "Xóa"
 */

/** Thông báo dùng chung (toast, xác nhận, lỗi) theo từng phân hệ. */
export const MESSAGES = {
  // ─── THÔNG BÁO CHUNG (COMMON TOASTS) ──────────────────────────────────────────
  COMMON: {
    SAVE_SUCCESS: "Lưu dữ liệu thành công",
    SAVE_FAILED: "Không thể lưu dữ liệu",
    UPDATE_SUCCESS: "Cập nhật dữ liệu thành công",
    UPDATE_FAILED: "Không thể cập nhật dữ liệu",
    DELETE_SUCCESS: "Xóa dữ liệu thành công",
    DELETE_FAILED: "Không thể xóa dữ liệu",
    COPY_SUCCESS: "Đã sao chép vào bộ nhớ tạm",
    UPLOAD_SUCCESS: "Tải lên tệp thành công",
    UPLOAD_FAILED: "Không thể tải lên tệp đính kèm",
    DOWNLOAD_SUCCESS: "Tải xuống tệp thành công",
    DOWNLOAD_FAILED: "Không thể tải xuống tệp",
    FETCH_FAILED: "Không thể tải danh sách dữ liệu",
    NETWORK_ERROR: "Lỗi kết nối máy chủ. Vui lòng thử lại sau.",
  },

  // ─── SÁNG KIẾN (INNOVATIONS) ──────────────────────────────────────────────
  INNOVATION: {
    CREATE_SUCCESS: "Tạo sáng kiến thành công",
    CREATE_FAILED: "Không thể tạo sáng kiến mới",
    UPDATE_SUCCESS: "Cập nhật sáng kiến thành công",
    UPDATE_FAILED: "Không thể cập nhật sáng kiến",
    DELETE_SUCCESS: "Xóa bản nháp sáng kiến thành công",
    DELETE_FAILED: "Không thể xóa bản nháp sáng kiến",
    SUBMIT_SUCCESS: "Nộp sáng kiến thành công",
    SUBMIT_FAILED: "Không thể nộp sáng kiến",
    CONFIRM_DELETE_TITLE: "Xóa bản nháp sáng kiến?",
    CONFIRM_DELETE_DESC: "Hành động này không thể hoàn tác. Bản nháp sẽ bị xóa vĩnh viễn.",
  },

  // ─── HỘI ĐỒNG (COUNCILS) ──────────────────────────────────────────────────
  COUNCIL: {
    CREATE_SUCCESS: "Thành lập hội đồng thành công",
    CREATE_FAILED: "Không thể tạo hội đồng mới",
    PLAN_FAILED: "Không thể đề xuất phương án",
    UPDATE_SUCCESS: "Cập nhật hội đồng thành công",
    UPDATE_FAILED: "Không thể cập nhật hội đồng",
    DELETE_SUCCESS: "Xóa hội đồng thành công",
    DELETE_FAILED: "Không thể xóa hội đồng",
    SCORE_SUCCESS: "Lưu phiếu chấm điểm thành công",
    SCORE_FAILED: "Không thể lưu phiếu chấm điểm",
    CONFIRM_DELETE_TITLE: "Xóa hội đồng thẩm định?",
    CONFIRM_DELETE_DESC: "Hội đồng và các phân công liên quan sẽ bị xóa khỏi hệ thống.",
  },

  // ─── ĐÁNH GIÁ & THI ĐUA (EVALUATION & EMULATION) ───────────────────────────
  EVALUATION: {
    PERIOD_CREATE_SUCCESS: "Tạo đợt đánh giá thành công",
    PERIOD_CREATE_FAILED: "Không thể tạo đợt đánh giá",
    PERIOD_CLOSE_SUCCESS: "Đóng đợt đánh giá thành công",
    PERIOD_CLOSE_FAILED: "Không thể đóng đợt đánh giá",
    DOSSIER_SUBMIT_SUCCESS: "Gửi hồ sơ đánh giá thành công",
    DOSSIER_SUBMIT_FAILED: "Không thể gửi hồ sơ đánh giá",
    DOSSIER_RETURN_SUCCESS: "Trả về hồ sơ thành công",
    DOSSIER_RETURN_FAILED: "Không thể trả về hồ sơ",
    VOTE_SUBMIT_SUCCESS: "Gửi phiếu bỏ phiếu thành công",
    VOTE_SUBMIT_FAILED: "Không thể gửi phiếu bỏ phiếu",
    CONFIRM_PERIOD_CLOSE_TITLE: "Đóng đợt đánh giá này?",
    CONFIRM_PERIOD_CLOSE_DESC: "Sau khi đóng, viên chức sẽ không thể chỉnh sửa hoặc nộp hồ sơ.",
    CONFIRM_RETURN_TITLE: "Trả về hồ sơ viên chức?",
    CONFIRM_RETURN_DESC: "Hồ sơ sẽ được chuyển về trạng thái cần chỉnh sửa bổ sung.",
  },

  // ─── TÀI KHOẢN & HỆ THỐNG (AUTH & SYSTEM) ─────────────────────────────────
  AUTH: {
    LOGIN_SUCCESS: "Đăng nhập thành công",
    LOGIN_FAILED: "Sai tài khoản hoặc mật khẩu",
    LOGOUT_SUCCESS: "Đăng xuất thành công",
    CHANGE_PASSWORD_SUCCESS: "Đổi mật khẩu thành công",
    CHANGE_PASSWORD_FAILED: "Không thể đổi mật khẩu",
    UNAUTHORIZED: "Bạn không có quyền thực hiện thao tác này",
  },
} as const;
