# Bàn giao pipeline template DOCX v2

Nhánh FE và BE: `feature/template-marker-engine`.
Editor đã bổ sung canvas tương tác: [kế hoạch và kết quả Visual V2](visual-template-editor-v2-plan.md).
Phase 0 được bỏ theo yêu cầu. Các kiểm thử dùng fixture và DB H2 riêng;
không migrate dữ liệu PostgreSQL/MinIO đang sử dụng.

## Phần đã triển khai

| Phase | Kết quả |
| --- | --- |
| 1 | Quét OpenXML ở frontend, xác định vị trí bằng XML, biên dịch marker, golden và round-trip test |
| 2 | Lưu file gốc nguyên vẹn, file biên dịch, schema và hash theo phiên bản; kiểm tra schema/marker hai chiều |
| 3 | Duyệt biến, sửa cấu hình, gộp/bỏ qua, chọn slot thủ công, preview iframe cô lập CSS; lưu/mở lại template |
| 4 | Form đa kiểu, validation, vẽ/tải chữ ký, ảnh, tệp đính kèm, bảng và Excel |
| 5 | Điền marker giữ định dạng run, nhân bản dòng bảng, ảnh inline đúng ô, xuất và xem trước chính file đã tải |
| 6 | Nâng cấp v1 có xác nhận, giữ tên biến, yêu cầu chọn lại ảnh chưa rõ vị trí, lưu trữ phiên bản cũ và báo cáo migration |
| 7 | Unit, golden, browser, API thật, DB riêng, tương thích v1, mở bằng Word và LibreOffice |
| 8 | Tài liệu, script kiểm tra và phân luồng v1/v2; giữ phần tương thích v1 đến khi dữ liệu triển khai đã chuyển hết |

Mỗi lần xuất lưu phiên bản template cùng dữ liệu nhập ở server. Nút
**Mở lại dữ liệu đã lưu** khôi phục đúng schema đã dùng, kể cả khi có phiên bản
template mới hoặc bộ nhớ trình duyệt bị xóa. Chỉ người tạo hoặc quản trị template
được đọc lại dữ liệu nhập.

## Sử dụng

1. Mở `/templates/new`, chọn DOCX và duyệt kết quả quét.
2. Sửa tên, kiểu, lựa chọn, bắt buộc, quy tắc kiểm tra hoặc định dạng xuất.
   Chữ ký/ảnh chọn slot đoạn văn, ô hoặc ảnh hiện có trong Word.
3. Xác nhận duyệt, lưu template; dùng **Điền biểu mẫu** để xuất thử.
4. Template v1 mở qua banner **Nâng cấp template**. Biến cũ thiếu vị trí phải
   được đặt lại hoặc bỏ qua có xác nhận. Không tự đoán ô đầu tiên.
5. Lịch sử phiên bản cho tải file gốc, template đã biên dịch và bản v1 lưu trữ.

## Kết quả xác minh

- 82 kiểm thử frontend qua; build TypeScript/Vite và lint các module mới qua.
- 103 kiểm thử backend DOCX, API, DB, migration và tương thích cũ qua, không bỏ qua
  khi bật cả `marker.browser` và `marker.visual.artifact`.
- 13 fixture quét → biên dịch → quét lại và render original/compiled trong iframe.
  Ba mẫu thật giữ nguyên chiều rộng/font ô tiêu đề dưới CSS ngoài cố tình gây nhiễu.
- E2E qua API thật: upload, preview, lưu, reload, thêm phiên bản, điền hai ảnh,
  tải Word, xóa bộ nhớ trình duyệt, mở lại dữ liệu và nâng cấp v1 có ảnh cũ.
- Browser bổ sung: dọn dấu chấm, tên biến dài, màu theo kiểu, hai khoảng trống ký/tệp,
  Space, chỉnh chiều cao, save/reload, không tràn ngang ở màn hình 390/1600px;
  xác nhận xóa có hủy và retry khi API lỗi. Backend kiểm tra xóa các phiên bản,
  tài liệu và đối tượng lưu trữ liên quan bằng DB H2 riêng.
- Word mở được bộ fixture biên dịch và file xuất. Bốn file xuất đều có hai chữ ký
  inline ở hai cột riêng. Nội dung dài đưa cả hai chữ ký từ trang 1 sang trang 5.
  Số dòng và chiều rộng ô tiêu đề của mẫu thật giữ nguyên so với file gốc.
- LibreOffice mở/kết xuất bốn file bằng Times New Roman trên máy. Hai ảnh ở hai
  vị trí riêng và cùng dịch xuống khi văn bản dài; mẫu dài nằm trang 4 trong
  LibreOffice. Các dòng tiêu đề giữ text/font/vị trí và xuống dòng; riêng dòng
  `KHOA/VIỆN: …` được dọn dấu viết tay có chủ đích, nhãn/font/tọa độ dọc giữ
  nguyên. Hai ứng dụng có thể phân trang khác nhau.
- File liên thông mới có chữ ký trái, tệp phải, không đè dòng họ tên trong Word
  và LibreOffice; Word xác nhận liên kết tệp và độ rộng cột không đổi. Kiểm tra
  PDF LibreOffice xác nhận hình học, font 13pt cho giá trị và giữ cỡ nhãn/suffix
  gốc; không dùng PDF để xác nhận annotation liên kết đính kèm.

Lệnh chạy lại, định dạng marker, API và cách mở rộng được ghi trong
[template-marker-engine.md](template-marker-engine.md).

## Phạm vi bàn giao và giới hạn

- Chưa chạy migration trên DB thật. Dùng SQL additive phía BE hoặc cấu hình
  Hibernate update hiện có khi triển khai. Giữ bản sao dữ liệu theo quy trình dự án.
- Chưa xóa engine v1, editor HTML và nhánh tọa độ phục vụ template cũ. Chúng được
  chặn với v2. Chỉ xóa sau khi kiểm kê xác nhận không còn template v1 cần sử dụng;
  không xóa các phiên bản/file lịch sử của tài liệu đã xuất.
- Preview trình duyệt không thay thế toàn bộ Microsoft Word. Chỉnh bố cục/font
  tùy ý bằng Word rồi tải lại file gốc. V2 giữ định dạng nguồn, không ép toàn bộ
  tài liệu về một font/cỡ chữ/giãn dòng và không cam kết khớp từng pixel mọi DOCX.
- Bảng lặp gộp dọc hoặc có bảng lồng trong hàng mẫu được báo lỗi rõ ràng. Bảng
  lồng cố định vẫn có thể chứa biến thường. Tên biến v1 ngoài cú pháp marker cần
  ánh xạ dữ liệu trước khi nâng cấp.
- Tùy chọn dọn dải chấm/gạch/tab viết tay bật mặc định cho upload mới, tắt với
  template đã lưu cho đến khi được bật có chủ đích. Nhãn nguồn, dấu câu trong
  văn bản và số thập phân được giữ. File gốc luôn nguyên vẹn.
- Kiểu chữ điền được cấu hình theo field: Times New Roman 12/13pt, giãn dòng
  1.15–1.3, justify cho nội dung dài. Trường mới mặc định 13pt/1.15; template cũ
  không có chính sách giữ cách xuất cũ. Chỉ run giá trị đổi font, nhãn/suffix giữ
  định dạng nguồn. Header/footer giữ căn lề và giãn dòng; slot giữ chiều cao tối thiểu.
- Công cụ thêm vị trí ký/tệp tạo paragraph cùng ô bảng trước dòng họ tên, giữ
  chiều rộng cột; hàng fixed-height chuyển sang minimum-height để không cắt ảnh.
  Sidebar chỉnh khoảng ký; Space/Enter tại dòng ký tăng chiều cao. File đính kèm
  được xuất thành liên kết tên tệp theo cơ chế hiện có.

File kiểm chứng ở `KLTN-FE/artifacts/docx-scan/`, `KLTN-BE/target/marker-fill/`
và `KLTN-BE/target/marker-libreoffice/` đều là đầu ra kiểm thử được Git bỏ qua.
