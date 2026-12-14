# Lỗi phát hiện khi test toàn hệ thống trên fe2 — 2026-12-14

### L01 – Đăng nhập tài khoản bị khoá chỉ báo "Chưa xác thực" (nhỏ)
- A4: khoá gv4.ddt.test rồi đăng nhập → bị chặn đúng, nhưng thông báo nên là "Tài khoản đã bị khoá, liên hệ quản trị viên".
- Ảnh: `tests/live-fe2/shots/A4-login-locked.png`

### L02 – Thông báo khi lưu quyết định không có tiêu chí nói về "Đợt" (nhỏ)
- B3a: lưu quyết định mới khi đã xoá hết tiêu chí → toast "Đợt chưa có bộ tiêu chí chấm điểm." Đây là trang quyết định, nên ghi "Quyết định chưa có tiêu chí chấm điểm."
- Ảnh: `tests/live-fe2/shots/B3a-no-criteria.png`

### L04 – Dịch vụ AI trên fe2 dùng nhầm CSDL dev (cấu hình, nghiêm trọng cho demo)
- E2: "Tìm sáng kiến tương tự" trả về sáng kiến đã xoá ("[Test] Ứng dụng AI hỗ trợ chấm bài thực hành…", "Đã công nhận").
- Schema `ai` trong CSDL fe2 (`ep-wispy-violet…`) trống, còn CSDL dev (`ep-long-butterfly…`) có 57 bản chỉ mục → biến `DATABASE_URL` của app kltn-ai trên Dokploy đang trỏ sang dev.
- Sửa: đặt `DATABASE_URL` của kltn-ai = CSDL fe2 (dạng `postgresql+psycopg://neondb_owner:…@ep-wispy-violet-bidc6omt-pooler…/neondb?sslmode=require`), redeploy kltn-ai. Sáng kiến nộp sau đó tự được lập chỉ mục; bài nộp trước khi sửa bấm "Tìm lại" trên trang chi tiết.
- Đã xử lý tạm 15:55: QLKH bấm "Đồng bộ kho đối chiếu" → "Vẫn xoá 57 sáng kiến" (trang Đồng bộ AI), kho còn 9 bài thật. Nhưng AI vẫn ghi vào CSDL dev → vẫn phải sửa `DATABASE_URL`.
- Ảnh: `tests/live-fe2/shots/E2-draft-check.png`

### L05 – Tác giả xoá bài đã nộp: thông báo "Vai trò không phù hợp cho thao tác này" (nhỏ)
- E5 (API DELETE /api/innovations/{id} bởi tác giả, bài SUBMITTED) → nên báo "Sáng kiến đã nộp, không thể xoá".

### L06 – Link tệp đính kèm trong file Word trỏ về fe.rushcord.click (cấu hình)
- E1: Mẫu 2 lưu `fileUrl = https://fe.rushcord.click/form-attachments/...` → link trong file Word/PDF mở sai site. Biến `PUBLIC_APP_URL` của BE fe2 phải là `https://fe2.rushcord.click`.

### L07 – Đồng tác giả không thấy sáng kiến trong "Sáng kiến của tôi" / dashboard (trung bình)
- E8: gv2.cntt.test là đồng tác giả bài của gv1 → danh sách 0, dashboard 0, dù mở trực tiếp chi tiết thì xem được.
- `InnovationRepository.searchMyInnovations` chỉ lọc `i.user_id = :userId`.

### L08 – Thành lập hội đồng: tự đặt tác giả bài trong hội đồng (học vị thấp) làm Chủ tịch (trung bình)
- G1: chọn 6 GV (có PGS.TS.) + ThS. Bùi Quốc Anh (tác giả 1 bài trong hội đồng) → bước 2 tự gán CT = ThS. Bùi Quốc Anh.
- Đề xuất: chủ tịch mặc định ưu tiên người không có bài trong hội đồng và học hàm/học vị cao (PGS.TS > TS > ThS), hoặc người lập hội đồng.
- Ảnh: `tests/live-fe2/shots/G1-plan-step2.png`

### L09 – Mẫu 3, 4, 5: tiêu đề "TRƯỜNG ĐẠI HỌC CÔNG NGHỆP" thiếu chữ I (lỗi từ file Word gốc)
- H2: PDF biên bản in "CÔNG NGHỆP". File gốc `D:\Doc\Mẫu biểu\Mau_03. Biên bản họp đơn vị.docx` (và Mẫu 4, 5) đã sai sẵn; Mẫu 1, 2 đúng → sửa trong `tools/bieu-mau/build.py` rồi đẩy phiên bản mới.

### L10 – Tạo hội đồng Trường xong, danh sách vẫn "0" đến khi bấm Làm mới (nhỏ)
- I1: /councils/plan (cấp Trường) → Tạo 1 hội đồng → quay về /university/councils hiện "Chưa có hội đồng nào"; bấm "Làm mới" mới thấy. Cần invalidate query danh sách hội đồng sau khi tạo.
- Ảnh: `tests/live-fe2/shots/I1-created.png`

### L11 – Sáng kiến "Không chấm điểm" không có đường tới công nhận (nghiệp vụ, cần chốt)
- Bài "Quy trình số hoá hồ sơ thực tập…" (gv6.cntt, không chấm điểm): HĐ Khoa chỉ "Chỉ theo dõi", đóng HĐ Khoa xong vẫn `PENDING_KHOA_REVIEW`; không vào được HĐ Trường (chỉ lấy KHOA_APPROVED);
  `POST /api/innovations/{id}/school-decision` đã tắt ("Duyệt trực tiếp đã dừng…"), FE đã gỡ nút từ commit 99aff9c; trang Công bố chỉ nhận TRUONG_APPROVED.
- Hệ quả: Mẫu 4 (nguồn `isScore=false`, trạng thái TRUONG_APPROVED/FINAL_APPROVED) luôn rỗng.

### L12 – Công bố sáng kiến không cập nhật kho đối chiếu AI (trung bình)
- Sau khi công bố QĐ 1268 (4 bài FINAL_APPROVED), bài mới gần trùng "Chatbot hỗ trợ tư vấn tuyển sinh…" (Đợt 2) KHÔNG thấy bài đã công nhận; bấm "Đồng bộ kho đối chiếu" xong mới thấy (đứng đầu).
- `RecognitionDecisionService.publish` đổi trạng thái nhưng không phát `AiEvents.InnovationChanged` → kho AI giữ trạng thái cũ tới lượt đồng bộ 2 giờ sáng.
