# Phase 0 – Spike chọn engine editor (2026-11-08)

Môi trường: app Vite riêng `D:\KLTN\editor-spike` (không đụng KLTN-FE). Test tự động bằng Playwright + Edge:
`spike-superdoc.mjs`, `spike-image.mjs`, `spike-signature.mjs`. Ảnh chụp trong `out/`.

Packages: `superdoc@2.29.0`, `@superdoc-dev/react@1.16.2` (AGPL-3.0); `@docx-editor.dev/react@2.35.0` (Apache-2.0 + Pro).

## SuperDoc – kết quả

| # | Tiêu chí | Kết quả | Ghi chú |
|---|---|---|---|
| 1 | Render đúng bố cục | ĐẠT | Mẫu viên chức: quốc hiệu dạng bảng, dòng chấm, Times New Roman, phân trang. "VIÊN CHỨCNăm học" dính chữ là do file gốc. |
| 2 | Tạo SDT bằng code từ vùng quét chuột | ĐẠT | `doc.selection.current({includeText})` → `doc.create.contentControl({kind:'inline', tag:'kltn:ho_va_ten', alias, at, content:'[ho_va_ten]'})`. `contentControls.list/patch/move/delete`, checkbox/date/dropdown/repeatingSection đều có. |
| 3 | Badge xanh | ĐẠT (cần CSS) | DOM có `data-sdt-tag="kltn:..."`, `data-sdt-alias`, `data-sdt-id`. Style bằng `[data-sdt-tag^="kltn:"]`. |
| 4 | Ảnh/chữ ký nổi + wrap | ĐẠT phần lớn | `create.image({at:{kind:'inContentControl'}})` chèn ảnh vào SDT chữ ký; `images.convertToFloating`, `setWrapType('Square'…)`, `setPosition`, `setSize` → export có `wp:anchor` + `wrapSquare` trong SDT. Có khung resize + nút di chuyển ✥ sẵn. **Lưu ý:** convertToFloating mặc định neo margin/top-left → phải gọi `setPosition` (vRelativeFrom paragraph); kéo chuột tự động chưa đổi `marginOffset`, 1 lỗi `WorkerTransportError RENDER dom.failed` sau kéo → cần lớp kéo thả riêng gọi `setPosition({marginOffset})`. Giá trị wrap viết hoa: `Inline|None|Square|Tight|Through|TopAndBottom`. |
| 5 | Enter/Tab/gõ chữ | ĐẠT | Gõ Enter + text + Tab hoạt động, text API thấy nội dung mới. |
| 6 | Export giữ cấu trúc | ĐẠT | Số bảng/đoạn không đổi ngoài phần sửa; SDT tag còn nguyên. |
| 7 | Bản quyền | ĐẠT (AGPL) | Toàn bộ API dùng ở trên là bản miễn phí. AGPL: phải công khai mã nguồn nếu cung cấp dịch vụ – chấp nhận cho KLTN. `@superdoc-dev/template-builder` nay cũng AGPL (không phải MIT). |

Lưu ý kỹ thuật: API trình duyệt **bất đồng bộ** (mọi lệnh trả Promise). Không gọi API trên instance đã dispose khi đổi file (lỗi `deferred-mutation-document-changed`).

## docx-editor (eigenpal)

Không chạy đầy đủ. Core có tree-ops tương đương (`insertInlineContentControl`, `positionDrawing`, `setDrawingWrap`) nhưng lớp automation công khai thuộc Pro theo tài liệu → rủi ro license/API nội bộ.

## Quyết định

**Chọn SuperDoc.** Giữ `DocxEditorAdapter` để có thể thay engine. Việc cần xử lý ở Phase 2/4: CSS badge, lớp kéo thả ảnh nổi gọi `setPosition`, neo ảnh theo đoạn sau `convertToFloating`.
