# Visual Template Editor V2 — Zero CSS

## Bổ sung theo yêu cầu mới

1. Giao diện: màu text xanh IUH, ảnh/chữ ký lục, bảng tím, ngày teal, file hổ
   phách; Fit Width thực theo viewport, tên dài wrap trong sidebar, badge truncate
   có tooltip; chuyển trạng thái nhẹ và tôn trọng reduced motion.
2. Dọn viết tay: bỏ các dải chấm/gạch trống và tab leader phục vụ nhập tay;
   không xóa dấu câu trong văn bản, số thập phân hay nhãn gốc. Mặc định cho upload mới,
   template đã lưu bật tùy chọn để áp dụng có chủ đích.
3. Space ký: chọn dòng chức danh để thêm paragraph slot ngay sau nó, trong cùng
   ô bảng, trước dòng họ tên. Điều chỉnh chiều cao/spacing bằng OpenXML, giữ
   tcW/tblGrid. Ảnh inline hoặc tệp đính kèm theo schema hiện có.
4. Xóa template: dùng API hiện có sau dialog xác nhận; thông báo rõ xóa cả dữ liệu
   và file liên quan. Hủy không gửi request; lỗi giữ dialog và hiện thông báo.
5. Chuẩn hóa giá trị điền: chính sách JSON tùy chọn trên từng field (13pt/1.15
   mặc định, chọn 12–13pt và 1.15–1.3). Chỉ run giá trị nhận Times New Roman;
   nhãn/cột/header giữ nguyên. Văn bản dài justify, trường ngắn giữ căn lề nguồn.
   Template cũ thiếu chính sách tiếp tục xuất như trước.
6. Kiểm thử từng bước: unit XML/format, browser slot/long-name/delete, API thật,
   Word và LibreOffice. Không xuất HTML/CSS, không sửa trực tiếp Word trên web.

Không cam kết đồng nhất từng pixel/phân trang sau khi đổi font hoặc thay nội
dung. Quy chuẩn xuất dùng OpenXML, không phải CSS của preview.

Yêu cầu: giữ nguyên chữ được bôi đen, chèn badge sau vùng chọn, sidebar phải,
kéo badge tới điểm neo OpenXML và chỉ biên dịch từ DOCX/schema.

1. Ánh xạ preview: bookmark tạm trong bản sao chỉ để render; đối chiếu nội dung
   đoạn và offset UTF-16. Không dùng thứ tự DOM hay tìm đoạn bằng text để đoán.
2. Canvas trái, sidebar phải: zoom, danh sách biến, active config, slot thủ công
   và các cấu hình/bảng/migration hiện có được giữ.
3. Bôi đen: tạo insertion binding `from=to=endOffset`, làm sạch nhãn, tên chống
   trùng, focus sidebar. Chữ gốc và run properties không bị thay.
4. Badge/DnD: badge có ID occurrence; drop caret ánh xạ về part/path/offset;
   cập nhật một binding. Giữ ràng buộc nhóm bảng, không chuyển thành tọa độ HTML.
5. Lưu/điền/xuất: dùng compiler/API hiện có, không nhận HTML. Kiểm tra XML sạch,
   toàn vẹn file gốc, header/footer, bảng và style; kiểm thử browser thực tế.

Tiêu chí: selection qua nhiều run, nhãn đánh số, tên trùng, kéo qua ô khác,
zoom, xóa, lưu/reload và điền/xuất giữ đúng vị trí; từ chối mapping mơ hồ;
không có bookmark/HTML/CSS preview trong compiled DOCX. Giữ đường v1 nguyên vẹn.

Không thể cam kết mọi DOCX phân trang giống từng pixel giữa hai ứng dụng.
Giữ font và bố cục nguồn; không ép font/khổ giấy của tài liệu gốc bằng CSS.

## Kết quả triển khai

- Canvas trái, sidebar phải có thu gọn, zoom 75/100/125%/vừa chiều rộng,
  active card, danh sách/xóa/gộp/bỏ qua và cấu hình bảng/ảnh/tệp hiện có.
- Bôi đen bằng chuột qua nhiều run tạo insertion marker sau nhãn; tự focus tên
  trong form. Tên trùng thêm hậu tố. Nhãn hành chính không bị thay thế.
- Badge xanh IUH, ảnh/chữ ký xanh lục; kéo native HTML5 và chỉ báo điểm thả.
  Một occurrence được di chuyển qua đoạn/ô bằng part/path/offset. Có nút
  **Đặt lại vị trí** cho thao tác click thay cho kéo thả.
- **Lưu & điền thử** lưu phiên bản rồi mới mở form. Nút điền bản đã lưu bị
  khóa khi đang có sửa đổi chưa lưu, tránh điền nhầm schema cũ.
- Render-copy chỉ thêm bookmark tạm để đối chiếu. Compiler không thể nhận
  DOM preview; compiled DOCX không có bookmark `_kltn_view_`, badge, HTML hay CSS.
- Giữ nguyên font, paragraph/run properties, tblGrid/tcW, section và ZIP parts
  không sửa. Chèn nội dung mới có thể làm Word xuống dòng tự nhiên.
- **Thêm vị trí chữ ký / Thêm vị trí tệp**: chọn dòng chức danh hoặc hướng dẫn
  ký, tạo đoạn riêng ngay sau dòng đó trong cùng ô. Có thể dùng Space/Enter tại
  dòng ký và chỉnh chiều cao 24–216pt, khoảng trước/sau 0–72pt trong sidebar.
  Hàng có chiều cao cố định chuyển sang chiều cao tối thiểu để ảnh không bị cắt;
  chiều rộng cột không đổi. Lưu/mở lại khôi phục khoảng trống từ OpenXML.
- **Dọn dải chấm và gạch trống viết tay**: mặc định bật với file mới, tùy chọn
  với template đã lưu. Loại dải chấm, gạch và tab viết tay, giữ nhãn gốc,
  dấu câu trong văn bản và số thập phân.
- Sidebar phân màu text/số xanh IUH, ngày teal, bảng tím, chữ ký/ảnh lục,
  tệp hổ phách. Tên dài xuống dòng; badge co gọn có tooltip. Đã kiểm tra không
  tràn ngang ở viewport 390px và 1600px; hiệu ứng tôn trọng reduced motion.
- **Xóa template** dùng dialog xác nhận rõ phạm vi xóa, không xóa khi hủy;
  lỗi API giữ dialog cho phép thử lại. Backend kiểm tra xóa dữ liệu/file liên quan.
- Chuẩn hóa từng giá trị điền bằng `textStyle`, mặc định trường mới 13pt/1.15;
  chọn 12/13pt, giãn dòng 1.15–1.3 hoặc tắt. Không đổi font nhãn/suffix nguồn.
  Đoạn dài justify trừ tiêu đề/đoạn căn giữa hoặc phải; slot giữ khoảng tối thiểu.
  Template cũ không có `textStyle` tiếp tục giữ định dạng nguồn.

## Kiểm thử và giới hạn

Chạy `npm run test:docx`, `npm run test:docx:visual`,
`npm run test:docx:browser`, `npm run test:docx:review`,
`npm run test:docx:form`, `npm run test:docx:digitization`, `npm run build`.

82 unit/golden test gồm selection qua run đậm/nghiêng, nhãn đánh số, chống trùng,
đổi binding sang ô phải, text trùng nhưng path khác, mapping không khớp phải
bị từ chối, và đối chiếu properties/ZIP. Browser dùng sự kiện chuột/drag native
qua Chrome DevTools, kiểm tra focus, caret, sidebar, zoom, xóa và save/reload.
Luồng API thật còn kiểm tra biến tạo bằng quét chữ → lưu → form → điền text và
hai chữ ký → tải DOCX → mở lại dữ liệu từ server → migration v1.

Bổ sung đã xác minh: 103/103 backend test khi bật browser và artifact check;
16 template biên dịch mở được bằng Word. Sáu file xuất được Word mở và kiểm tra
chữ ký/slot/font; LibreOffice kết xuất và kiểm tra hình học, cỡ/font giá trị,
nhãn/suffix gốc. Khoảng ký/tệp không đè họ tên, độ rộng cột giữ nguyên. Dòng
`KHOA/VIỆN: …` mất dấu viết tay có chủ đích; nhãn, font và tọa độ dọc giữ nguyên,
các dòng đầu trang khác so khớp nguyên trạng. Không kiểm tra annotation liên kết
qua PDF; hyperlink DOCX được kiểm tra bằng OpenXML và Word.

Các vùng renderer không ánh xạ chính xác (ví dụ một số textbox/phương trình,
đoạn bị renderer tách hoặc ký hiệu đặc biệt) không cho đoán điểm neo. Dùng
chọn vị trí thủ công khi cần. Vùng chọn phải trong cùng một paragraph Word.
Header/footer lặp dùng cùng part/path của nguồn, không phải thứ tự DOM.
Biến bảng giữ cấu trúc hàng mẫu; không kéo riêng marker biên/cột ra ngoài nhóm
vì như vậy làm sai bảng. Text/ảnh/chữ ký thông thường được di chuyển độc lập.
Khi ảnh/chữ ký chuyển vào đoạn đã có chữ, căn ảnh quay về theo đoạn Word để
không vô tình căn giữa toàn bộ tiêu đề; chiều rộng cấu hình vẫn được giữ.

Ảnh giao diện: `artifacts/docx-scan/visual-editor.png`.
File kiểm chứng: `artifacts/docx-scan/visual-compiled.docx`.
Ảnh và DOCX thử khoảng ký/tệp: `artifacts/docx-scan/digitized-slots.png`,
`digitized-slots.docx`; file đã điền ở BE `target/marker-fill/digitized-slots-filled.docx`.
Tài liệu engine và các script kiểm tra Word/LibreOffice xem
[template-marker-engine.md](template-marker-engine.md).
