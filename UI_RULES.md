# QUY TẮC THIẾT KẾ & PHÁT TRIỂN GIAO DIỆN (UI RULES - IUH)

> Bộ quy chuẩn giao diện áp dụng bắt buộc cho toàn bộ dự án KLTN-FE, đảm bảo giao diện sạch sẽ, thân thiện, đồng nhất theo chuẩn nhận diện Đại học Công nghiệp TP.HCM (IUH) và loại bỏ hoàn toàn phong cách AI Slop.

---

## 1. Nội dung chữ trên giao diện (Microcopy & Text Clarity)

- **Cấu trúc đầu trang tinh giản:**
  - Mỗi trang **chỉ có:** breadcrumb, tiêu đề (`<h1>`), và hành động chính (các button góc phải nếu có).
  - **KHÔNG** thêm dòng mô tả phụ (`<p className="text-sm text-slate-500">...`) dưới tiêu đề trừ khi người dùng bắt buộc phải đọc thông tin đó để thao tác đúng nghiệp vụ.
- **Chống lặp thông tin (No Redundancy):**
  - **KHÔNG** lặp một thông tin ở nhiều chỗ (ví dụ: tên bước đã có ở stepper/wizard thì không lặp lại nguyên văn ở tiêu đề card và trong câu mô tả bên dưới).
  - Không đặt các số thứ tự kỹ thuật/đề tài (ví dụ: `1.1`, `1.2`, `1.3`, `3.`) vào nhãn Tabs hoặc Card Title hiển thị cho người dùng.
- **Tiêu chuẩn nhãn (Label) & Gợi ý (Helper text / Hint):**
  - **KHÔNG** dùng helper text/hint chỉ để "lấp chỗ trống". Label rõ nghĩa kết hợp placeholder thích hợp là đủ.
  - Hint chỉ được dùng khi field có quy tắc nghiệp vụ không hiển nhiên (ví dụ: định dạng đặc biệt, ràng buộc độ dài/giới hạn dung lượng), tối đa **1 dòng**.
  - Label ngắn gọn, tối đa **~3–4 từ**.
- **Tiêu chuẩn nút bấm (Button Labels):**
  - Luôn dùng **động từ hành động** ngắn gọn cho nút: `Lưu`, `Tạo`, `Nộp`, `Xóa`, `Tìm`, `Đóng`.
  - **KHÔNG** viết cả câu dài trên nút (ví dụ: tránh dùng *"Bấm vào đây để tiến hành gửi hồ sơ"*).
  - **KHÔNG** viết chú thích phụ dưới nút bấm (ví dụ: cấm chữ nhỏ kiểu *"Hủy bất cứ lúc nào"*).
- **Loại bỏ nhãn cố định / Badge trang trí vô nghĩa:**
  - **KHÔNG** dùng badge/tag mang thông tin cố định không phục vụ cho việc ra quyết định hoặc thao tác (ví dụ: cấm gắn badge tĩnh mang tên trường *"Đại học Công nghiệp TP.HCM (IUH)"* ở góc mọi trang).
  - Chỉ dùng Badge cho trạng thái động của thực thể (ví dụ: `Bản nháp`, `Chờ duyệt`, `Đã duyệt`, `Từ chối`).

---

## 2. Màu sắc & Nhận diện thương hiệu IUH (No AI Gradients)

- **CẤM Gradient lòe loẹt:**
  - Tuyệt đối không dùng `bg-gradient-to-r`, `bg-gradient-to-b` hay `bg-clip-text` trên tiêu đề, thanh tiến trình, thanh timeline hay nút bấm.
  - Sử dụng màu đơn sắc có chiều sâu: Nền trung tính rõ ràng, tạo khối bằng viền mảnh `1px solid` (`border-slate-200`) và đổ bóng siêu nhẹ (`shadow-2xs` hoặc `shadow-xs`).
- **Hệ màu nhận diện IUH:**
  - **IUH Dark Blue (Chủ đạo):** `#21409A` (tương ứng với token `bg-primary`, `text-primary`). Sử dụng cho Header, primary buttons, active tabs, icon điểm nhấn.
  - **IUH Yellow (Nhấn phụ):** `#FDB924` (token `text-amber-600`, `bg-amber-500`). Dùng cho cảnh báo nhẹ, huy hiệu chờ duyệt, điểm nhấn cần chú ý.
  - **IUH White & Neutral Slate:** Toàn bộ bảng màu xám/trung tính dùng nhất quán họ màu **`Slate`** (`slate-50`, `slate-100`, `slate-200`, `slate-500`, `slate-900`). Không trộn lẫn ngẫu nhiên giữa `gray` và `slate`.
  - **Màu trạng thái (Status Colors):**
    - Hoàn thành / Duyệt: `Emerald` (`bg-emerald-50`, `text-emerald-700`, viền `border-emerald-200`).
    - Đang xử lý / Chờ: `Amber` (`bg-amber-50`, `text-amber-700`, viền `border-amber-200`).
    - Từ chối / Lỗi: `Red` / `Rose` (`bg-red-50`, `text-red-600`, viền `border-red-200`).

---

## 3. Icon

- **Thư viện & Kích thước thống nhất:**
  - Chỉ dùng thư viện duy nhất: `lucide-react`.
  - Kích thước quy chuẩn nghiêm ngặt:
    - **16px (`h-4 w-4`):** Sử dụng trong button, thẻ table, badge, dropdown item.
    - **20px (`h-5 w-5`):** Sử dụng trong tiêu đề trang, header hộp thoại dialog.
- **CẤM các icon gợi liên tưởng AI:**
  - Tuyệt đối cấm các icon: `Sparkles`, `Wand`, `Wand2`, `Bot`, `Brain`, `BrainCircuit`, `Stars`, `Zap`, `Cpu`, `Atom` và các biểu tượng tương tự.
  - Không dùng hiệu ứng gradient tím/xanh phát sáng kiểu "AI".
- **Tính ngữ nghĩa của Icon (Semantic Icons):**
  - Icon phải mô tả đúng hành động hoặc đối tượng thực tế:
    - Tạo mới / Thêm: `Plus`
    - Chỉnh sửa: `Pencil` (hoặc `Edit3`)
    - Xóa: `Trash2`
    - Xem chi tiết: `Eye`
    - Tìm kiếm: `Search`
    - Tải về: `Download`
- **Chống lạm dụng trang trí:**
  - **KHÔNG** thêm icon trang trí vào tiêu đề Card nếu icon đó không đóng góp giá trị nhận diện nội dung (loại bỏ thói quen cứ có CardTitle là nhét kèm một icon nhỏ).

---

## 4. Thông báo (Toast, Confirm, Lỗi)

- **Quy chuẩn nội dung Toast:**
  - Toast tối đa **1 dòng**, độ dài **≤ 60 ký tự**.
  - Tuân thủ nghiêm ngặt công thức câu:
    - Thành công: `"<Động từ> <đối tượng> thành công"` (ví dụ: *"Lưu bản nháp thành công"*, *"Nộp sáng kiến thành công"*).
    - Thất bại: `"Không thể <động từ> <đối tượng>"` (ví dụ: *"Không thể xóa sáng kiến"*, *"Không thể nộp sáng kiến"*).
- **Thông báo lỗi (Error Handling):**
  - Nói ngắn gọn điều gì sai và cách xử lý tiếp theo cho người dùng.
  - **Tuyệt đối KHÔNG** hiển thị mã lỗi kỹ thuật, stack trace, chuỗi JSON raw backend (như `err.response?.data?.message` chưa qua xử lý) lên giao diện người dùng.
- **Hộp thoại xác nhận xóa (Delete Confirm Dialog):**
  - **CẤM** dùng hàm nguyên thủy trình duyệt `window.confirm()` hoặc `confirm()`. Bắt buộc dùng component Dialog của hệ thống.
  - Tiêu chuẩn nội dung:
    - Tiêu đề hộp thoại: **≤ 6 từ** (ví dụ: *"Xác nhận xóa sáng kiến?"*).
    - Nội dung xác nhận: Đúng **1 câu** rõ ràng (ví dụ: *"Hành động này sẽ xóa vĩnh viễn bản nháp và không thể hoàn tác."*).
    - Nút hành động: Chỉ gồm 2 nút: `"Hủy"` (variant outline/ghost) và `"Xóa"` (variant destructive).
  - **Bố cục bắt buộc** — dùng `useConfirmDialog()` (`src/components/common/ConfirmDialog.tsx`), không tự dựng Dialog xác nhận riêng:
    - Đầu hộp thoại: tiêu đề (câu hỏi, ví dụ *"Xóa đợt sáng kiến?"*) ở góc trái, nút đóng **X** góc phải, **đường kẻ** ngăn cách bên dưới.
    - Thân: đúng 1 câu; được in đậm tên đối tượng (ví dụ tên đợt).
    - Chân: căn phải — `"Hủy"` dạng chữ (ghost, màu thương hiệu) rồi nút hành động có nền (đỏ `destructive` khi xóa).
    - Không thêm icon vào tiêu đề, không dùng "Hủy bỏ"/"Xác nhận xóa" — dùng "Hủy" và động từ cụ thể ("Xóa", "Xóa đợt").
- **Quản lý thông báo tập trung:**
  - Toàn bộ câu thông báo (message) phải được định nghĩa tập trung trong tệp hằng số: `src/constants/messages.ts`.
  - **KHÔNG** hard-code rải rác các chuỗi thông báo tự do trong từng component.

---

## 5. Hệ thống Font chữ & Thang đo (Typography Scale)

- **Đồng nhất Font chữ:**
  - Toàn bộ giao diện sử dụng font Sans-serif: `'Be Vietnam Pro', system-ui, -apple-system, sans-serif`.
  - Số liệu, mã code hoặc định danh kỹ thuật (ID, mã hội đồng) dùng font Monospace: `'JetBrains Mono', monospace`.
- **Thang kích thước chuẩn (Strict Type Scale):**
  - **Heading trang (h1):** `text-xl` hoặc `text-2xl` (`font-bold tracking-tight text-slate-900`).
  - **Subheading (h2, Card Title):** `text-sm` hoặc `text-base` (`font-semibold text-slate-900`).
  - **Body text:** `text-sm` (`leading-relaxed text-slate-700`).
  - **Phụ chú / Microcopy cần thiết:** `text-xs` hoặc `text-[13px]` (`text-slate-500`).
  - **Badge / Tag nhãn nhỏ:** `text-xs` (`font-medium`). Không dùng font nhỏ hơn `11px`.

---

## 6. Tận dụng tối đa shadcn/ui & Chống lặp Component

- **Luôn ưu tiên shadcn/ui:**
  - Modal/Popup: Dùng [`Dialog`](src/components/ui/dialog.tsx), [`DialogContent`](src/components/ui/dialog.tsx), [`DialogHeader`](src/components/ui/dialog.tsx). Tuyệt đối không tự viết overlay bằng thẻ `div fixed`.
  - Bảng dữ liệu: Dùng [`Table`](src/components/ui/table.tsx), [`TableHeader`](src/components/ui/table.tsx), [`TableRow`](src/components/ui/table.tsx). Không dùng thẻ HTML `<table>`, `<tbody>` thô.
  - Thanh tiến trình: Dùng [`Progress`](src/components/ui/progress.tsx) với prop `value`.
  - Chuyển tab / Bộ chọn chế độ: Dùng [`Tabs`](src/components/ui/tabs.tsx), [`TabsList`](src/components/ui/tabs.tsx). Không ghép nối mảng `<button>` thủ công.
  - Phân trang: Sử dụng component chung [`Pagination.tsx`](src/components/common/Pagination.tsx). Không tự viết lại bộ phân trang cục bộ.
- **Tái sử dụng Component (DRY Principle):**
  - Bảng sáng kiến ở các cấp (Cá nhân, Khoa, Toàn trường) phải dùng component tái sử dụng chung `InnovationDataTable` và `InnovationFilterToolbar`.
  - Màn hình quản lý hội đồng cấp Khoa và cấp Trường phải dùng chung một layout điều khiển.

---

## 7. Dữ liệu thật & Trạng thái rỗng (No Mock Data in Production)

- **CẤM bịa dữ liệu giả:**
  - Tuyệt đối không hardcode fallback dữ liệu giả (ví dụ: gán sẵn `total = 6`, `approved = 3`, hoặc gán sẵn `85 điểm` trong phiếu chấm) khi backend trả về rỗng hoặc bằng 0.
- **Bắt buộc có EmptyState chân thực:**
  - Khi người dùng chưa có dữ liệu, hiển thị component `EmptyState` với thông điệp rõ ràng và nút kêu gọi hành động (CTA) hướng dẫn tạo mới (ví dụ: *"Bạn chưa đăng ký sáng kiến nào. Bắt đầu tạo sáng kiến đầu tiên"*).

---

## 8. Tiêu đề mục trong Card / Form (Section Header)

- Mọi mục bên trong card, form nhiều bước hoặc trang cấu hình dùng **một kiểu tiêu đề duy nhất**: component `SectionHeader` (`src/components/common/SectionHeader.tsx`).
  - Icon thương hiệu `h-5 w-5 text-[#21409A]` + tiêu đề `text-base font-semibold text-slate-900`, đường kẻ dưới (`border-b pb-3`).
  - Hành động của mục (Select tham chiếu, nút "Làm mới", "Lấy từ thư viện"…) đặt ở prop `actions` bên phải tiêu đề.
- **KHÔNG** trộn các kiểu: chữ in hoa nhỏ (`uppercase text-xs`), chữ màu xanh không icon, tiền tố "A./B.", "Bước N:" (tên bước đã có trên stepper).
- Mỗi nhóm nội dung lớn là **một Card riêng** với `SectionHeader` của nó (ví dụ: Thông tin quyết định / Nội dung hướng dẫn / Thang điểm).

---

## 9. Bộ lọc danh sách (List Filters)

- Phân loại danh sách (giai đoạn, trạng thái, đợt, khoa…) đặt trong **thanh bộ lọc** (`DataTableToolbar` → `filters`) dưới dạng `Select`, không dùng hàng Tabs riêng phía trên bảng.
- Giá trị mặc định luôn là **"Tất cả …"**; có thể kèm số lượng từng nhóm trong nhãn lựa chọn (ví dụ *"Đã chuyển Trường (3)"*).
- Lọc ở **backend**: giá trị bộ lọc gửi thành tham số API (ví dụ `stage`, `status`, `roundId`); "Tất cả" = không gửi tham số. **CẤM** tải toàn bộ dữ liệu về rồi lọc/ẩn ở frontend.
- Nút "Đặt lại" phải đưa mọi bộ lọc (kể cả giai đoạn) về "Tất cả".
