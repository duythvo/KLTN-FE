# Nghiệm thu: Trình soạn thảo biểu mẫu Word v3

Phạm vi: menu **Biểu mẫu Word v3** (`/templates-v3`). Gồm soạn biểu mẫu trực tiếp trên file Word, biến dạng content control `kltn:<mã>`, điền form, xuất Word và nâng cấp biểu mẫu v2 cũ.
Nhánh: `feat/template-editor-v3` (KLTN-FE, KLTN-BE).

---

## 1. Cách chạy nghiệm thu

### 1.1. Nghiệm thu tự động trên ứng dụng thật

Bộ test đi qua trang đăng nhập thật, menu thật và KLTN-BE thật (Spring Boot, Postgres, MinIO), không giả lập API.

```bash
# Yêu cầu: Docker đang chạy MinIO + Redis (docker compose của KLTN-BE), KLTN-BE đã mvn compile
npm run acceptance:v3:up      # Postgres tạm (docker, cổng 55432) + KLTN-BE cổng 8099
npm run acceptance:v3         # 12 bước NT-01…NT-12 → tests/acceptance/out/report.md + ảnh + file .docx
npm run acceptance:v3:down    # dừng KLTN-BE nghiệm thu, xoá Postgres tạm
```

Môi trường nghiệm thu **không đụng DB dùng chung** (Neon):

- datasource được ghi đè sang Postgres tạm;
- file lưu vào bucket MinIO riêng `kltn-acceptance`;
- đăng nhập bằng tài khoản demo `superadmin / password123` mà `AdminUserInitializer` tạo sẵn.

### 1.2. Bộ test tự động khác

| Lệnh | Nội dung |
|---|---|
| `npm run test:v3:editor` | Editor: quét bảng, quét chữ, nhận nguồn dữ liệu, bấm badge, di chuyển, ô nổi, chữ ký, Enter/gõ chữ, lưu, mở lại |
| `npm run test:v3:form` | Form điền: tự điền từ hồ sơ, dữ liệu mẫu, xem trước Word, tạo và tải Word (dùng SdtFillService thật) |
| `npm run test:v3:workspace` | Trang v3: danh sách, lọc, xoá, kích hoạt, nâng cấp mau01 v2 → v3 (bộ chuyển thật), điền thử, tạo mới |
| `npx vitest run tests/docx-scan/v3-sources.test.ts` | Nguồn dữ liệu "Trường thông minh" (năm học, ngày, hồ sơ) |
| KLTN-BE `mvnw test -Dtest='MarkerToSdtMigratorTest,MarkerTemplate*Test,Sdt*Test,FloatingFieldTransformerTest,DocxFill*Test'` | 80 test: validator, fill, bảng, ô nổi, nâng cấp 12 mẫu v2 thật, lưu trữ (H2) |

Các bộ test browser dùng Chrome của Playwright, hoặc Edge của máy khi đặt `BROWSER_CHANNEL=msedge`.

---

## 2. Kết quả chạy ngày 08/11/2026

| Bộ test | Kết quả |
|---|---|
| Nghiệm thu trên ứng dụng thật (NT-01…NT-12) | **12/12 đạt** |
| e2e editor / form / workspace | **Đạt / Đạt / Đạt** |
| Vitest v3 | **6/6 đạt** |
| KLTN-BE (form, SDT, nâng cấp, lưu trữ) | **80 đạt**, 2 bỏ qua (SdtCrossCheckTest cần file đầu ra của e2e) |

Chi tiết từng bước nghiệm thu tự động:

| Mã | Bước | Yêu cầu được kiểm | Kết quả |
|---|---|---|---|
| NT-01 | Đăng nhập, mở menu "Biểu mẫu Word v3" | Trang v3 riêng có trong menu | Đạt |
| NT-02 | Tạo biểu mẫu mới từ file Word | Tải .docx, mở trình soạn thảo Word | Đạt |
| NT-03 | Quét bảng | Chỉ bảng có viền ngoài đủ; header lá làm cột (`stt, ho_va_ten, nam_sinh, que_quan`); bảng quốc hiệu bị bỏ qua | Đạt |
| NT-04 | Quét chữ "Họ và tên" | Biến hiện ngay cạnh nhãn (`Họ và tên: [ho_va_ten]`); cột phải mở cấu hình; tự gợi ý nguồn "Dữ liệu người dùng · Họ và tên" | Đạt |
| NT-05 | Chèn ô chữ ký | Khung chữ ký nổi có bao chữ | Đạt |
| NT-06 | Kiểm tra và lưu | KLTN-BE đối chiếu biến ↔ content control 1-1, lưu docx vào MinIO và schema vào Postgres | Đạt |
| NT-07 | Mở lại | Biến còn nguyên trong file Word, không có biến "chưa đặt" | Đạt |
| NT-08 | Kích hoạt từ danh sách | Vòng đời biểu mẫu Nháp → Đang dùng | Đạt |
| NT-09 | Điền thử | Họ tên tự điền từ hồ sơ; xem trước bản Word; tạo và tải .docx; file xuất không còn content control hay placeholder | Đạt |
| NT-10 | Nâng cấp mẫu v2 → v3 | Chạy thử: 13 marker → biến Word, 3 trường giữ cấu hình; mở editor; "Kiểm tra" không lỗi; bản v2 còn trong lịch sử | Đạt |
| NT-11 | Mẫu đã nâng cấp điền ra Word | Bảng và ngày tách phần ("08 tháng 11 năm 2026") điền như v2 | Đạt |
| NT-12 | Màn hình cũ | Tab "Cấu hình biểu mẫu" và đường dẫn `/templates/:id/visual-editor` vẫn chạy | Đạt |

---

## 3. Danh sách kiểm tra thủ công

Đây là những điểm máy không tự đánh giá được, người nghiệm thu đánh dấu.

**Độ trung thực với Word.** Mở file .docx tải về (NT-09) bằng **Microsoft Word** và so với file gốc.

- [ ] Lề trang, font Times New Roman, cỡ chữ và giãn dòng giữ như file gốc
- [ ] Số trang bằng bản gốc (khi giá trị điền có độ dài tương đương)
- [ ] Bảng quốc hiệu và khối ký không viền giữ nguyên, không bị kẻ thêm viền
- [ ] Bảng dữ liệu có đủ số dòng đã nhập; dòng mẫu không còn trống thừa
- [ ] Chữ ký nằm đúng khung đã đặt, đúng chế độ bao chữ, đúng tỉ lệ ảnh
- [ ] Ô đánh dấu ☐/☒ hiển thị đúng lựa chọn
- [ ] Word mở file không báo lỗi hay "nội dung không đọc được"

**Soạn thảo (giống Word).**

- [ ] Enter, Backspace, Space, Tab, Shift+Tab (thụt lề và danh sách) hoạt động như Word
- [ ] Undo / Redo, in đậm / nghiêng / gạch chân, căn lề
- [ ] Kéo khung chữ ký, kéo góc để đổi kích thước; đổi "Bố cục với chữ" (vuông, sát, trên-dưới, trước/sau chữ)
- [ ] Biến chữ chuyển "Ô nổi" rồi kéo tự do trên trang; chuyển lại "Cùng dòng với chữ"
- [ ] "Di chuyển" biến sang dòng hoặc ô bảng khác; "Đặt thêm vị trí" (một biến xuất hiện nhiều chỗ)
- [ ] Quét chữ của một lựa chọn để tạo nhóm ☐ (chọn một hoặc chọn nhiều)

**Cột cấu hình bên phải.**

- [ ] Quét chữ thì thẻ "Tạo biến" hiện ở cột phải; tên biến dài được rút gọn ≤ 4 từ
- [ ] Bấm badge trong trang thì mở "Chỉnh sửa biến" đúng biến đó
- [ ] Loại field: Trường cơ bản / Trường thông minh (người dùng, sáng kiến, năm học, ngày hiện tại)
- [ ] Tìm kiếm và lọc theo nhóm trong "Danh sách thuộc tính"; thu gọn hoặc mở cột
- [ ] Màu badge: chữ xanh dương, lựa chọn tím, chữ ký/ảnh xanh lá, bảng xanh lục lam, người dùng hồng, sáng kiến vàng, tự động xanh ngọc

**Form điền.**

- [ ] Trường thông minh tự điền (họ tên, đơn vị, email, SĐT, mã cán bộ, tên sáng kiến, năm học, ngày) và vẫn sửa được
- [ ] Kiểm tra dữ liệu: số điện thoại, email, CCCD, trường bắt buộc
- [ ] Bảng: thêm dòng, nhập và xuất Excel
- [ ] Chữ ký: vẽ tay hoặc tải ảnh
- [ ] Điền biểu mẫu từ màn hình sáng kiến (DynamicForm) tự lấy tên sáng kiến

**Nâng cấp dữ liệu cũ.**

- [ ] Nâng cấp từng biểu mẫu v2 thật đang dùng; "Điền thử" ra file giống bản v2
- [ ] Biểu mẫu v1 (chưa có marker): "Tạo lại trên v3" mở hộp tạo mới với tên, loại và đợt điền sẵn

---

## 4. Hạn chế đã biết

- **Biểu mẫu v1 không nâng cấp tự động được** vì chưa có marker. Phải tải lại file Word gốc lên v3 và quét lại; nút "Tạo lại trên v3" điền sẵn thông tin.
- **Phần dự phòng VML của text box** (`mc:Fallback`, dành cho Word 2007) không được chuyển đổi, giống cách v2 đọc file. Word 2010 trở lên luôn dùng phần chính.
- **Tạo text box hoặc ô nổi** phải đi qua KLTN-BE (`/v3/floating`), editor nạp lại tài liệu sau thao tác. SuperDoc chưa có API tạo text box.
- **SuperDoc** (`superdoc@2.29.0`) dùng giấy phép AGPL, đã được chấp nhận.
- **Xuất PDF** chưa thuộc phạm vi v3.

---

## 5. Sau khi nghiệm thu đạt: dọn phần cũ

Chỉ làm khi đã đánh dấu đủ mục 3 và không còn biểu mẫu v2 đang dùng mà chưa nâng cấp.

**KLTN-FE: có thể xoá**

- `src/features/formTemplates/components/VisualTemplateEditor.tsx` (editor v1, khoảng 618 KB) và các thành phần chỉ nó dùng
- Editor quét v2: `TemplateScanPage`, `TemplateScanReview`, `VisualDocxCanvas`, `TemplateUpgradePage` (nâng cấp v1 → v2)
- `src/lib/docx-scan/*` **trừ** `markers.ts` và `infer.ts`, vì v3 vẫn dùng hai file này
- Các route `/templates/new-v2`, `/templates/:id/upgrade`; trỏ `/templates/:id/visual-editor` về `/templates-v3/:id`
- Tab "Cấu hình biểu mẫu" trong Quản lý đợt chuyển sang trỏ tới trang v3

**KLTN-FE: phải giữ**

- `docxtemplater`, `pizzip`: vẫn được `src/lib/docxExportHelper.ts` dùng ở các trang Đánh giá (CvSupplement, PersonalEvaluationDossier, UnitEvaluationProposalMaster)
- `docx-preview`, `mammoth`: kiểm tra lại nơi dùng trước khi gỡ

**KLTN-BE: có thể xoá sau khi không còn bản v1 nào được điền**

- `util/DocxGenerator.java` (khoảng 4200 dòng), `DocxPlaceholderScanner`, `DocxTextIndexer`, `DocxVisualEditor` và các API v1 tương ứng
- Engine v2 (`service/form/marker/DocxFillService`) phải giữ đến khi mọi tài liệu đã tạo bằng v2 không còn cần tạo lại

---

## 6. Xác nhận nghiệm thu

| | Họ tên | Ngày | Ý kiến | Ký |
|---|---|---|---|---|
| Người nghiệm thu | | | ☐ Đạt ☐ Đạt có điều kiện ☐ Không đạt | |
| Người thực hiện | | | | |
