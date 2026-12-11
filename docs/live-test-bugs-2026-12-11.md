# Lỗi phát hiện khi test trực tiếp fe2 — 2026-12-11

Test trên https://fe2.rushcord.click (DB Neon dev), đợt "[Test AI case 9] Đợt thử kiểm tra bản nháp 11/12", giai đoạn Khoa chấm.

## B1 — QTV khoa thấy nút "Thêm đồng tác giả" trên sáng kiến của người khác (đã nộp)
- Tài khoản: tk.cntt.test (QUAN_TRI_VIEN_KHOA). Mở /innovations/6e04831c-… ("Ứng dụng blockchain…" của gv1, trạng thái Đã nộp).
- Tab Tổng quan hiện nút "Thêm đồng tác giả" và câu "Nhấn 'Thêm đồng tác giả' nếu đề tài có nhiều thành viên tham gia".
- Mong đợi: chỉ tác giả, khi còn bản nháp, mới thấy nút/câu này; người xem (QTV, hội đồng) chỉ đọc.
- Ảnh: `tests/live-fe2/shots/s2-detail.png`

## B2 — AI kiểm trùng: mức "Trùng cao" mâu thuẫn với lời giải thích
- Sáng kiến "Ứng dụng blockchain xác thực văn bằng" so với "Hệ thống điểm danh … khuôn mặt": nhãn **Trùng cao** (luật chép nguyên văn 67%),
  nhưng giải thích viết "giải pháp cốt lõi khác nhau"; phần trùng chỉ là Thực trạng, Hiệu quả.
- Nguyên nhân khả dĩ: luật "chép nguyên văn ≥ x%" nâng mức lên Trùng cao kể cả khi đoạn chép là phần chung (thực trạng/hiệu quả), không phải giải pháp.
- Lưu ý: dữ liệu test có các mục thực trạng/hiệu quả viết giống nhau, nên đây đúng là trường hợp biên cần quyết định: có nên chỉ tính chép nguyên văn ở phần Giải pháp không.
- Ảnh: `tests/live-fe2/shots/s2-ai-result.png`

## B3 — Ô chọn đợt khi lập hội đồng liệt kê mọi đợt, kể cả đợt đã kết thúc; 3 đợt trùng tên
- /councils/plan?level=KHOA: danh sách gồm "[Test] Đợt sáng kiến 2025-2026", "Đợt 1…" (COMPLETE) và 3 mục cùng tên "Đợt 2 - Năm học 2026-2027" — không phân biệt được.
- Không chọn sẵn đợt đang ở giai đoạn chấm (UI_RULES §9: mặc định đợt đang mở); khoa đã cố định nhưng vẫn ghi "Chọn đợt và khoa".
- Đề xuất: chỉ liệt kê đợt đang ở giai đoạn chấm cấp tương ứng, chọn sẵn khi chỉ có 1; thêm năm học/ngày vào nhãn khi trùng tên.

## B4 — Nút "n cần xem" đếm trùng
- Phương án 2 hội đồng có 4 bài nằm cùng hội đồng với tác giả → nút ghi "5 cần xem": 1 (kiểm tra "Không tự chấm bài mình") + 4 (lưu ý từng bài) — cùng một vấn đề đếm 2 lần.
- Đề xuất: đếm = số kiểm tra chưa đạt + lưu ý không thuộc kiểm tra nào; hoặc ghi "1 cần xem · 4 lưu ý".

## B5 — Kéo thả thẻ lên tab hội đồng khác không có tác dụng  ✅ đã sửa (chưa push)
- Thả thẻ "Phòng thí nghiệm ảo…" lên tab "Hội đồng 2": không chuyển (10/9 giữ nguyên). dnd-kit mặc định so diện tích giao nhau của cả thẻ (rộng ~550px) → luôn trúng tab đang mở.
- Sửa: `PlanBoard.tsx` dùng `collisionDetection` theo vị trí con trỏ (`pointerWithin`). Menu ⋯ → Chuyển sang vẫn chạy đúng.
- Ảnh: `tests/live-fe2/shots/s3-dragging.png`

## B6 — Thông báo trợ năng của kéo thả bằng tiếng Anh, lộ mã nội bộ
- Vùng aria-live đọc "Draggable item i|0|a75e… was dropped over droppable area c|0".
- Đề xuất: truyền `accessibility.announcements` tiếng Việt cho DndContext ("Đã chuyển … sang Hội đồng 2").

## B7 — Hộp "Xác nhận đóng hội đồng?": nút xác nhận tên "Đóng" trùng nút X "Đóng"
- Hai nút cùng nhãn "Đóng" (một là xác nhận đóng hội đồng, một là tắt hộp) — dễ bấm nhầm, trình đọc màn hình không phân biệt được.
- Đề xuất: nút xác nhận ghi "Đóng hội đồng" (màu đỏ/nhấn mạnh).

## B8 — Bài "chỉ theo dõi" kẹt "Chờ khoa duyệt" sau khi đóng hội đồng; nút "Xác nhận kết quả" luôn mờ
- Sau khi đóng HĐ2 (Khoa): 4 bài is_score=false vẫn PENDING_KHOA_REVIEW trong DB.
- Tab Kết quả thẩm định hiện nút "Xác nhận kết quả" cho các bài này nhưng `disabled` vì `scoreCount = 0` (CouncilDetailPage.tsx:813) — không có cách nào kết thúc, không có chú thích vì sao mờ.
- Cần quyết định nghiệp vụ: bài chỉ theo dõi kết thúc ở đâu (Khoa ghi nhận/không ghi nhận? tự chuyển trạng thái khi đóng HĐ?). Tối thiểu: ẩn nút với bài chỉ theo dõi.

## B9 — Hộp chấm lại lặp lý do 2 lần
- gv4 mở phiếu được yêu cầu chấm lại: "Được yêu cầu chấm lại: <lý do>" rồi ngay dưới "Được yêu cầu chấm lại · Phiếu của bạn lệch 65.0 điểm … Lý do: <lý do>".
- Đề xuất: giữ một khối (độ lệch + lý do + hướng dẫn).

## B10 — Tổng quan đợt: thẻ "Đã nộp" tính cả bản nháp
- /innovation-rounds (admin), đợt [Test AI case 9]: "Đã nộp 23 hồ sơ" nhưng chỉ 19 đã nộp + 4 bản nháp; "Chờ trường duyệt 14 — 61% tổng hồ sơ" cũng chia cho 23.
- Nguyên nhân: `RoundOverviewTab.tsx:110` dùng `statsData.totalInnovations` (gồm DRAFT). Nên dùng số đã nộp (`submitted`).

## B11 — Lập hội đồng tự xếp Chủ tịch không theo chức danh
- HĐ1 Trường: Chủ tịch = chuyên viên TCHC, trong khi có TS/PGS.TS thuộc BGH trong cùng hội đồng.
- Đề xuất: ưu tiên Chủ tịch theo chức danh (PGS.TS > TS > ThS) / thuộc BGH; người dùng vẫn đổi được bằng ⋯.

## B12 — Cho chọn người không có vai trò giảng viên vào hội đồng (không chấm được)  ⚠ nghiêm trọng
- tchc.test (chỉ ADMIN_TCHC) được chọn vào HĐ1 Trường, còn được xếp Chủ tịch. Đăng nhập chỉ thấy "Phân hệ Đánh giá đã ngưng…", không có "Hội đồng của tôi" → không chấm được → HĐ không bao giờ đủ phiếu, tới hạn các bài bị "không đạt" vì thiếu phiếu.
- Cần: hoặc lọc ứng viên (backend `plan` + ô "Thêm thành viên") chỉ người có vai trò chấm được, hoặc cho mọi thành viên hội đồng thấy mục "Hội đồng của tôi".

## B13 — "Thêm thành viên" vào hội đồng: không gõ tìm / không chọn được người  ✅ đã sửa (chưa push)
- Chi tiết hội đồng → Thành viên → Thêm thành viên → ô "Tìm và chọn nhân sự": danh sách mở ra nhưng không gõ được, click vào người thì bị hộp thoại chặn ("subtree intercepts pointer events").
- Nguyên nhân: `SearchableSelect` portal danh sách vào `document.body`, ngoài Radix Dialog (khoá focus + chặn click ngoài).
- Sửa: khi ô chọn nằm trong `[role=dialog]` thì portal vào chính hộp thoại, đổi toạ độ theo hộp thoại (có transform).

## B14 — Hộp chấm điểm tự xoá điểm + nhận xét đang nhập  ✅ đã sửa (chưa push)  ⚠ nghiêm trọng
- Lặp lại nhiều lần khi chấm liên tiếp (cthd, tvhd2, qlkh): đã chọn mức + điền 3 nhận xét, vài giây sau form trống, nút Lưu mờ.
- Nguyên nhân: `ScoreDialog.tsx` — `key={innovationId:dataUpdatedAt}` và `context.isFetching ? "Đang tải…"`: mỗi lần query ngữ cảnh tải lại ngầm (sau khi lưu phiếu khác cache bị làm mới…) form bị gỡ/dựng lại.
- Sửa: mỗi lần mở chờ đúng một lần tải mới rồi dựng form; các lần tải lại sau không đụng form. Kèm sửa B9 (không lặp lý do chấm lại).

## B15 — Màn "Hội đồng của tôi": 4 thẻ số bị kéo cao theo biểu đồ tròn  ✅ đã sửa (chưa push)
- Thẻ Được giao/Đã chấm/Còn lại/Cần chấm lại cao ~650px, trống bên dưới; khác kiểu thẻ ở Dashboard.
- Sửa: dùng `StatKpiCard` (một hàng 4 thẻ, thanh tỉ lệ ở thẻ Đã chấm), bỏ biểu đồ tròn.

## Chưa test xong (bị chặn bởi B12/B13 trên bản đang chạy)
- HĐ1 Trường thiếu phiếu của tchc → chưa chốt được; chưa test: đóng HĐ Trường, "Trường từ chối" (bài "Hệ thống phản hồi ý kiến" chấm 70), công bố, kết thúc đợt.

## Đã chạy đúng (không lỗi)
- Nộp/xem sáng kiến (gv1), dashboard khoa (19 hồ sơ, 15 chờ khoa, 4 chỉ theo dõi).
- AI kiểm trùng chạy thật (~15 s), có giải thích + nút So sánh, thông báo "có thể trùng cao" tới QTV khoa.
- Lập 2 hội đồng Khoa, tab Chrome, chuyển bài bằng ⋯, nhãn "Có tác giả", tạo xong về danh sách HĐ.
- Tác giả/đồng tác giả không có nút chấm bài mình; tiến độ "0/3 thành viên" đúng.
- Chấm đủ + TB ≥ 80 → tự "Khoa đã duyệt"; TB < 80 giữ "Chờ" tới khi đóng HĐ → "Khoa từ chối".
- Hội đồng Trường: lập 2 HĐ (đủ 3 kiểm tra), chấm, tiến độ, các tab giống cấp Khoa.
- Chấm lệch: phát hiện (≥15 điểm so với trung vị), thông báo người tạo HĐ, giữ bài; nhánh Chấm lại (thông báo thành viên, mục "Cần chấm lại", chấm lại → tự duyệt) và nhánh Chấp nhận kèm lý do đều đúng.
