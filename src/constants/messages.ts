/**
 * Hệ thống hằng số thông báo chuẩn (UI Messages)
 * Tuân thủ quy tắc: UI_RULES.md - Mục 4: Thông báo (toast, confirm, lỗi)
 * - Toast: tối đa 1 dòng, <= 60 ký tự
 * - Mẫu: "<Động từ> <đối tượng> thành công" / "Không thể <động từ> <đối tượng>"
 * - Confirm Dialog: Tiêu đề <= 6 từ, nội dung 1 câu, nút "Hủy" và "Xóa"
 */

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
