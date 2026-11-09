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
npm run acceptance:v3         # 13 bước NT-01…NT-12 (có NT-07b) → tests/acceptance/out/report.md + ảnh + file .docx
npm run acceptance:v3:down    # dừng KLTN-BE nghiệm thu, xoá Postgres tạm
```

Môi trường nghiệm thu **không đụng DB dùng chung** (Neon):

- datasource được ghi đè sang Postgres tạm;
- file lưu vào bucket MinIO riêng `kltn-acceptance`;
- đăng nhập bằng tài khoản demo `superadmin / password123` mà `AdminUserInitializer` tạo sẵn.

### 1.2. Bộ test tự động khác

| Lệnh | Nội dung |
|---|---|
| `npm run test:v3:editor` | Editor: quét bảng; thanh công cụ gọn và ghim khi cuộn (1366 px); Ctrl+quét chữ tạo biến ngay, nhận nguồn dữ liệu; hoàn tác; bôi đen không Ctrl không tạo biến; hai lần quét liên tiếp đều tạo biến; bấm badge; Nhân bản rồi kéo bản sao (có kính lúp); kéo thả badge sang dòng khác; Alt+thả thành ô nổi đúng chỗ; ô nổi kéo tự do; chữ ký; kéo khung chữ ký "Cùng dòng với chữ" và kéo ngắn 10–25 px đúng vị trí; đổi kiểu sang Chữ ký rồi kéo khung; Enter/gõ chữ; lưu; mở lại |
| `npm run test:v3:form` | Form điền: tự điền từ hồ sơ, dữ liệu mẫu, xem trước Word, tạo và tải Word (dùng SdtFillService thật) |
| `npm run test:v3:workspace` | Trang v3: danh sách, lọc, xoá, kích hoạt, nâng cấp mau01 v2 → v3 (bộ chuyển thật), điền thử, tạo mới |
| `npx vitest run tests/docx-scan/v3-sources.test.ts` | Nguồn dữ liệu "Trường thông minh" (năm học, ngày, hồ sơ) |
| `npx vitest run tests/docx-scan/v3-dates.test.ts` | Nhận diện dòng "ngày … tháng … năm …", "tháng … năm …", năm học (trống hoặc in sẵn) |
| KLTN-BE `mvnw test -Dtest='OoxmlRepairTest,MarkerToSdtMigratorTest,MarkerTemplate*Test,Sdt*Test,FloatingFieldTransformerTest,DocxFill*Test'` | 83 test: validator, fill, bảng, ô nổi, nâng cấp 12 mẫu v2 thật, sửa file Word lỗi, lưu trữ (H2) |

Các bộ test browser dùng Chrome của Playwright, hoặc Edge của máy khi đặt `BROWSER_CHANNEL=msedge`.

**Kiểm tra "mở được bằng Microsoft Word".** Mọi file .docx mà các bộ test tạo ra (file mẫu đã lưu, bản xem trước, bản tải về, mẫu nâng cấp) đều được mở bằng chính MS Word chạy ẩn (`tests/acceptance/wordCheck.mjs`). Máy không có Word thì bước này tự bỏ qua.

---

## 2. Kết quả chạy ngày 08/11/2026 (sau đợt sửa lỗi A–E)

| Bộ test | Kết quả |
|---|---|
| Nghiệm thu trên ứng dụng thật (NT-01…NT-12), kèm mở bằng MS Word | **12/12 đạt** |
| e2e editor / form / workspace, kèm mở bằng MS Word | **Đạt / Đạt / Đạt** |
| Vitest v3 | **6/6 đạt** |
| KLTN-BE (form, SDT, nâng cấp, sửa file, lưu trữ) | **83 đạt**, 2 bỏ qua (SdtCrossCheckTest cần file đầu ra của e2e) |

### 2.1. Các lỗi đã sửa trong đợt này

| # | Lỗi người dùng báo | Nguyên nhân | Cách sửa | Kiểm chứng |
|---|---|---|---|---|
| 4 | Word báo "Word experienced an error trying to open the file" | Khung chữ ký nổi được ghi cả `wp:align` lẫn `wp:posOffset`; chuẩn Word chỉ cho phép một trong hai | Editor chỉ ghi offset. KLTN-BE có thêm `OoxmlRepair` chạy khi lưu, khi tạo file và khi tải mẫu, nên **các mẫu đã lưu trước đó cũng tự khỏi** | File bạn tải về và file của mọi bộ test đều mở được bằng MS Word |
| 5 | Lưu mẫu xong không quay về trang trước | — | Lưu xong quay lại trang đã mở editor; danh sách tải lại trong `useEffect` và tô xanh dòng "Vừa lưu" | NT-06, test workspace |
| 1 | Phải bấm xác nhận mới tạo biến; di chuyển phải trỏ rồi bấm | — | Quét chữ là **tạo biến ngay** (kiểu text, tự gợi ý nguồn dữ liệu), có nút **Hoàn tác** và công tắc "Quét chữ: Tạo biến / Ô lựa chọn ☐ / Tắt (sửa chữ)". **Kéo thả badge** để di chuyển; **giữ Alt khi thả** thì thành ô nổi đúng chỗ thả | Test editor |
| 2 | Chọn kiểu Chữ ký phải đặt con trỏ rồi bấm nút | — | "Loại field" có nhóm *Chữ ký / Ảnh*: chọn là biến đổi ngay thành khung chữ ký tại chỗ; **kéo khung để đặt vị trí** (editor tự xử lý kéo vì SuperDoc không kéo được ảnh nằm trong content control) | Test editor (kéo đúng +120/+40 px) |
| 3 | Tải file và thao tác chậm | Chạy dev: Vite biến đổi worker 23 MB của SuperDoc thành khoảng 100 MB. Mỗi lần quét bảng hay tạo ô nổi đều dựng lại cả editor | Dev phục vụ worker nguyên bản. Nạp lại bằng `replaceFile` trong editor đang chạy. Tải trước code editor. Hiện "Đang mở file Word…" | Bảng đo dưới đây |

### 2.1b. Đợt sửa lỗi 09/11/2026

| # | Người dùng báo | Nguyên nhân tìm được | Cách sửa | Kiểm chứng |
|---|---|---|---|---|
| 1 | Kéo khung chữ ký đoạn ngắn không tới chỗ mong muốn | Khung ở bố cục "Cùng dòng với chữ" không kéo được (editor bỏ qua lặng lẽ). Khung nổi kéo đúng trong mọi phép đo | Kéo khung "Cùng dòng" thì chuyển thành khung nổi rồi đặt đúng chỗ thả. Sau khi đặt, editor đo lại vị trí đã vẽ và chỉnh tới khi khớp (sai số < 1,5 px). Tự cuộn khi kéo sát mép trên/dưới | Test editor: kéo (60,25), (10,0), (0,−12), (−25,8) đều đúng ±3 px |
| 2 | Quét chữ lúc được lúc không, phải chờ | Quét trong lúc editor đang tạo biến trước đó (~0,3–0,7 giây) bị bỏ qua không báo | Các lần quét xếp hàng, mỗi lần giữ vùng chọn của chính nó. Tạo biến không còn chờ đọc lại toàn bộ danh sách biến | Test editor: hai lần quét liên tiếp tạo đủ hai biến |
| 3 | Muốn bôi đen để sửa chữ mà không tạo biến | — | **Ctrl (⌘ trên Mac) + quét chữ** mới tạo biến hoặc ô ☐. Bôi đen thường là sửa chữ. Bỏ công tắc "Tắt" | Test editor, NT-04 |
| 4 | Một biến cần xuất hiện nhiều chỗ | — | Nút **Nhân bản** ở cột phải: thêm bản sao ngay cạnh biến gốc (cùng mã biến), kéo bản sao tới chỗ cần. Khi điền form, mọi bản nhận cùng giá trị. Thay cho nút "Đặt thêm vị trí" | Test editor |
| 5 | Con trỏ che chỗ thả khi kéo biến | — | **Kính lúp** phía trên con trỏ khi kéo: phóng to 2× vùng trang dưới con trỏ, có vạch cam chỗ thả | Test editor |
| 6 | Thanh công cụ quá dài, phải cuộn | Thanh của SuperDoc rộng 1205 px trong khung 952 px và cuộn theo trang | Thanh tự co theo khung (nút thừa vào menu ⋮) và **ghim trên trang** khi cuộn | Test editor ở 1366×768 |
| 7 | Tối ưu tốc độ | Mỗi lần gõ phím, editor đọc lại danh sách biến và vẽ lại cả cột phải | Chỉ vẽ lại khi danh sách biến thật sự đổi; tạo biến không chờ đọc lại danh sách | Test editor |

### 2.1c. Đợt listtask 09/11/2026 (mục 1–4; mục 5 phiếu chấm điểm tạm hoãn)

| # | Yêu cầu | Cách làm | Kiểm chứng |
|---|---|---|---|
| 3 | Thanh công cụ, menu chuột phải bằng tiếng Việt | Dịch qua `ui.toolbar.strings` (đủ mọi khoá) và `contextMenu.menuProvider`; phần SuperDoc vẽ cứng (aria-label, tuỳ chọn trong menu thả xuống, tên màu, tên kiểu đoạn Word) dịch theo từ điển, không bao giờ đụng nội dung trang. Ẩn nút không dùng (theo dõi thay đổi, AI, chế độ tài liệu, hình mờ, mục lục) và mục menu đánh dấu trang / tham chiếu chéo / chú thích. Gõ "/" không mở menu | Test editor: thu mọi nhãn, tooltip, mục menu của thanh công cụ, menu thả xuống và menu chuột phải; còn chữ tiếng Anh (ngoài tên phông, phím tắt) là test hỏng |
| 2 | Icon cho "Bố cục với chữ" | Nút hình minh hoạ (vạch xám là dòng chữ, khối xanh là khung) cho Cùng dòng / Bao quanh / Bao sát / Trên và dưới / Trước chữ / Sau chữ, kèm một câu giải thích; dùng được bằng phím mũi tên | Test editor (khung chữ ký, ô nổi) |
| 1 | Quét thông minh "ngày … tháng … năm …", "20…. - 20….." | Ctrl+quét bất kỳ chỗ nào trên dòng ngày → **một biến ngày**, mỗi chỗ trống một ô (`dd`/`MM`/`yyyy`, cùng mã biến), kể cả năm in sẵn "2025"; tự thêm khoảng trắng khi dấu chấm dính chữ. Form chỉ hỏi **một ngày**, mặc định ngày hiện tại. Năm học (kể cả "Năm học 2024-2025" in sẵn) → biến năm học, mặc định năm học hiện tại. Nút **Ngày tháng** liệt kê mọi dòng còn lại để tạo một lần | Vitest (các biến thể dấu chấm, `…`, `___`, chữ hoa); test editor (3 dòng ngày ký + năm học của file mẫu); KLTN-BE điền ra "ngày 08 tháng 11 năm 2026" ở cả 3 dòng |
| 4 | Upload/lưu chậm; cache, Redis, virtual thread, bất đồng bộ | KLTN-BE: upload hai file **song song** (virtual thread) **trước** khi mở transaction; transaction ngắn chỉ ghi metadata; lỗi DB thì xoá file vừa tải, không bao giờ có bản ghi trỏ tới file thiếu. Lưu lại biểu mẫu đã mở **không gửi lại file gốc** (gửi SHA-256; server kiểm tra trùng khớp phiên bản trước, dưới khoá dòng). File phiên bản có **ETag** + `Cache-Control: immutable` → mở lại không tải lại (304). Header **Server-Timing** và log cho từng chặng. Bật `spring.threads.virtual.enabled`, tắt `show-sql`, Redis xoá theo tiền tố bằng `SCAN`. FE: sau khi lưu chỉ đánh dấu dữ liệu cũ, không tải lại hàng loạt | JUnit (dùng lại file gốc; hash sai bị từ chối trước khi upload; DB lỗi không để file mồ côi; ETag); NT-07b |

**Mở file Word khi tạo biểu mẫu mới.** Đo được khoảng 85% thời gian là SuperDoc khởi động (nạp engine, dựng worker), không phụ thuộc file: file gần như trống vẫn mất 6,6 giây, file mẫu 7,7 giây (dev, đã có bộ đệm). Nay bấm "Tạo biểu mẫu mới" là mở ngay trang editor; editor khởi động với tài liệu trống **phía sau** hộp thoại "Tạo biểu mẫu", file Word chọn xong được nạp vào editor đang chạy. Từ lúc bấm "Mở trình soạn thảo" tới khi thấy trang Word: **2,2 giây** nếu ở hộp thoại 6 giây, 3,5 giây nếu 3 giây (trước: 7,7 giây).

Đo trên môi trường nghiệm thu (Postgres + MinIO cùng máy), header `Server-Timing` của lần lưu lại: `read 8, validate 8, precheck 4, storage 26, db 18, total 64 ms`. Với DB Neon (Singapore), phần `db` và `precheck` cộng thêm khoảng 30–60 ms mỗi lượt đi về; xem số thật trong DevTools → Network → chọn request `marker-versions` → Timing.

### 2.2. Tốc độ (file mẫu 36 KB, Edge, máy phát triển)

| Thao tác | Dev trước | Dev sau | Production sau |
|---|---|---|---|
| Mở file Word → hiện trang | 13–25 giây | **~7 giây** | **~4 giây** (~3,5 giây khi đã có bộ đệm) |
| Quét bảng / ô nổi (nạp lại file) | 9–15 giây | **1,8 giây** | **1,4 giây** |
| Quét chữ → biến hiện trên trang | ~1,5 giây | ~0,85 giây | ~0,83 giây |
| Một phím gõ | — | ~0,15 giây | nhanh hơn dev |

Phần ~3,5 giây còn lại khi mở file là thời gian SuperDoc khởi tạo worker và dàn trang. Muốn giảm tiếp phải sửa bên trong SuperDoc. Số liệu ở **bản build** (`npm run build`) phản ánh tốc độ người dùng thật; `npm run dev` luôn chậm hơn.

Chi tiết từng bước nghiệm thu tự động:

| Mã | Bước | Yêu cầu được kiểm | Kết quả |
|---|---|---|---|
| NT-01 | Đăng nhập, mở menu "Biểu mẫu Word v3" | Trang v3 riêng có trong menu | Đạt |
| NT-02 | Tạo biểu mẫu mới từ file Word | Tải .docx, mở trình soạn thảo Word | Đạt |
| NT-03 | Quét bảng | Chỉ bảng có viền ngoài đủ; header lá làm cột (`stt, ho_va_ten, nam_sinh, que_quan`); bảng quốc hiệu bị bỏ qua | Đạt |
| NT-04 | Ctrl + quét chữ "Họ và tên" | Biến được **tạo ngay** cạnh nhãn (`Họ và tên: [ho_va_ten]`); cột phải mở cấu hình; tự gợi ý nguồn "Dữ liệu người dùng · Họ và tên" | Đạt |
| NT-05 | Chèn ô chữ ký | Khung chữ ký nổi có bao chữ | Đạt |
| NT-06 | Lưu | KLTN-BE đối chiếu biến ↔ content control 1-1, lưu vào MinIO/Postgres; **quay về danh sách đã tải lại**; file mẫu mở được bằng MS Word | Đạt |
| NT-07 | Mở lại | Biến còn nguyên trong file Word, không có biến "chưa đặt" | Đạt |
| NT-07b | Lưu lại | Không gửi lại file gốc (phiên bản mới dùng đúng file gốc cũ); có `Server-Timing`; tải file phiên bản kèm ETag → 304 | Đạt |
| NT-08 | Kích hoạt từ danh sách | Vòng đời biểu mẫu Nháp → Đang dùng | Đạt |
| NT-09 | Điền thử | Họ tên tự điền từ hồ sơ; xem trước bản Word; tạo và tải .docx; file xuất không còn content control hay placeholder; **MS Word mở được** | Đạt |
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
- [ ] Kéo khung chữ ký đến chỗ bất kỳ (cả kéo ngắn vài mm, cả khung "Cùng dòng với chữ"), kéo góc để đổi kích thước; đổi "Bố cục với chữ" (vuông, sát, trên-dưới, trước/sau chữ)
- [ ] Kéo thả badge biến sang chỗ khác trong dòng, sang dòng khác, vào ô bảng; kính lúp hiện vùng dưới con trỏ khi kéo; kéo sát mép dưới thì trang tự cuộn
- [ ] Giữ Alt khi thả badge: biến thành ô nổi đúng chỗ thả; ô nổi kéo tự do; chuyển lại "Cùng dòng với chữ"
- [ ] "Nhân bản": bản sao hiện ngay cạnh biến, kéo tới chỗ khác; điền form thì mọi chỗ cùng giá trị
- [ ] Chế độ "Ctrl + quét chữ: Ô lựa chọn ☐": Ctrl + quét từng lựa chọn để tạo nhóm ☐ (chọn một hoặc chọn nhiều)
- [ ] Bôi đen không giữ Ctrl: in đậm/sửa chữ bình thường, không tạo biến
- [ ] Ctrl + quét nhanh nhiều nhãn liên tiếp: biến nào cũng được tạo
- [ ] Màn hình laptop (1366 px): thanh công cụ không tràn, cuộn trang vẫn thấy thanh công cụ
- [ ] Thanh công cụ, tooltip, các menu thả xuống và menu chuột phải đều tiếng Việt; gõ "05/03/2026" không bật menu
- [ ] "Bố cục với chữ" hiện bằng hình; rê chuột/đọc câu giải thích hiểu được từng kiểu
- [ ] Ctrl + quét một chỗ trên dòng "…, ngày ..... tháng ... năm 2025" → cả dòng thành một biến ngày (3 ô); điền form chọn một ngày → Word ra "ngày 05 tháng 03 năm 2026"
- [ ] Nút "Ngày tháng" liệt kê các dòng ngày ký / năm học còn lại; bỏ tích dòng không muốn rồi tạo
- [ ] Mở lại một biểu mẫu, sửa rồi lưu: nhanh hơn lần đầu (không tải lại file gốc); DevTools → Network → `marker-versions` → Timing hiện các chặng `storage`, `db`

**Cột cấu hình bên phải.**

- [ ] Ctrl + quét chữ thì biến được tạo ngay và "Chỉnh sửa biến" mở ở cột phải; tên biến dài được rút gọn ≤ 4 từ; quét dòng chấm "......" thì biến thay luôn dòng chấm
- [ ] Nút "Hoàn tác" trên thông báo gỡ biến vừa tạo, chữ gốc còn nguyên
- [ ] "Loại field" = Chữ ký / Hình ảnh: biến chữ đổi thành khung tại cùng vị trí
- [ ] Lưu mẫu xong quay về trang trước, danh sách tải lại và dòng vừa lưu được đánh dấu "Vừa lưu"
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
- **Tạo text box hoặc ô nổi** phải đi qua KLTN-BE (`/v3/floating`), sau đó editor nạp lại tài liệu (khoảng 1,5 giây). SuperDoc chưa có API tạo text box.
- **Mở file mất khoảng 3,5–4 giây ở bản build.** Đây là thời gian SuperDoc khởi tạo worker và dàn trang, không giảm thêm được từ phía ứng dụng.
- **Giấy phép.**
  - SuperDoc (`superdoc@2.29.0`) dùng giấy phép AGPL, đã được chấp nhận.
  - **Lưu ý:** phần lõi xử lý docx là gói phụ thuộc `@superdoc/docx-engine`, ghi rõ *"Proprietary software… DOCX Engine Proprietary License Agreement"* và cấm dịch ngược. Cần đọc điều khoản giấy phép này trước khi triển khai hoặc phát hành.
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
