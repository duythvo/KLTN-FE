# QUY TẮC THIẾT KẾ & PHÁT TRIỂN GIAO DIỆN (UI RULES)
> **Dự án:** Hệ thống Quản lý Sáng kiến & Đánh giá Thi đua IUH (`KLTN-FE`)  
> **Áp dụng:** Toàn bộ thành viên phát triển, AI Coding Agents và các đợt refactor giao diện.

---

## 1. NỘI DUNG CHỮ TRÊN GIAO DIỆN (CONTENT & MICROCOPY)

### 1.1. Bố cục phần đầu trang (Page Header)
* **Quy tắc bắt buộc:** Mỗi trang chỉ bao gồm:
  1. **Breadcrumb:** Đường dẫn điều hướng phân cấp (vd: `Trang chủ / Sáng kiến / Tạo mới`).
  2. **Tiêu đề trang (`<h1>`):** Ngắn gọn, đại diện cho thực thể hoặc chức năng cốt lõi.
  3. **Hành động chính (Primary Actions):** Cụm nút bấm quan trọng nhất đặt ở góc phải.
* **CẤM dòng mô tả phụ dưới tiêu đề:** Tuyệt đối **KHÔNG** thêm các đoạn `<p className="text-sm text-slate-500">` giải thích lại tiêu đề (vd: Tiêu đề là *"Danh sách Sáng kiến Toàn trường"*, cấm viết thêm *"Xem và quản lý tất cả các sáng kiến đã nộp trong toàn trường"*).
* **Ngoại lệ duy nhất:** Chỉ giữ lại mô tả nếu đó là chỉ dẫn kỹ thuật hoặc quy tắc nghiệp vụ bắt buộc người dùng phải đọc mới có thể thao tác đúng (vd: *"Hồ sơ sau khi gửi sẽ bị khóa không thể chỉnh sửa"*).

### 1.2. Chống lặp thông tin (No Redundancy)
* **Không lặp một thông tin ở nhiều nơi:** 
  * Không lặp tên bước ở thanh Stepper, ở tiêu đề Card bên dưới và lặp lại lần nữa trong đoạn mô tả.
  * Nếu tiêu đề Tab đã ghi *"Danh sách hội đồng"*, Card bên trong không lặp lại tiêu đề *"Danh sách hội đồng thẩm định"*.

### 1.3. Nhãn (Label), Gợi ý (Placeholder) & Trợ giúp (Helper text)
* **Nguyên tắc "Đủ là Dừng":** Label rõ nghĩa + Placeholder gợi ý định dạng là đủ.
* **CẤM helper text/hint lấp chỗ trống:** Không thêm dòng chữ nhỏ bên dưới ô nhập chỉ để giải thích điều hiển nhiên (vd: Dưới ô "Họ và tên", cấm ghi *"Vui lòng nhập họ và tên của bạn"*).
* **Quy chuẩn Hint:** Chỉ dùng khi trường nhập có quy tắc ngầm không hiển nhiên (giới hạn dung lượng tệp, quy tắc mật khẩu, định dạng mã số). Độ dài tối đa: **đúng 1 dòng**.

### 1.4. Huy hiệu (Badge / Tag)
* **CẤM badge thông tin cố định thừa thãi:** Không gắn badge tên trường, tên phân hệ hay thông tin hiển nhiên ngay cạnh tiêu đề trang (vd: Tiêu đề là *"Quản lý Hội đồng Khoa"*, cấm gắn thêm badge *"Cấp Khoa"* ngay bên cạnh).
* **Chỉ dùng Badge cho trạng thái biến động:** Badge chỉ dùng để biểu thị trạng thái động của dữ liệu (vd: *Đang chấm, Đã duyệt, Bị trả về, Quá hạn*).

### 1.5. Nhãn nút bấm (Action Buttons)
* **Độ dài nhãn:** Tối đa **3 - 4 từ**.
* **Bắt đầu bằng động từ hành động:** Ưu tiên dùng động từ dứt khoát: `Lưu`, `Tạo`, `Xóa`, `Gửi duyệt`, `Xuất Excel`, `Đóng`.
* **CẤM viết câu dài trên nút:**
  * ❌ *Thành lập hội đồng Khoa mới* ➔ ✅ *Tạo hội đồng*
  * ❌ *Bấm vào đây để nạp dữ liệu kiểm thử* ➔ ✅ *Nạp dữ liệu*
  * ❌ *Chuyển sang bước tiếp theo* ➔ ✅ *Tiếp tục*

---

## 2. MÀU SẮC & BỀ MẶT (CHỐNG AI GRADIENTS & CHUẨN IUH)

### 2.1. Nhận diện thương hiệu IUH
* **IUH Blue (Màu chủ đạo):** `#21409A` ➔ Sử dụng token `bg-primary`, `text-primary` hoặc `bg-iuh-blue`. Dùng cho Header, nút chính, trạng thái kích hoạt, border điểm nhấn.
* **IUH Yellow (Màu nhấn):** `#FDB924` ➔ Sử dụng token `bg-iuh-yellow` hoặc `bg-secondary`. Dùng cho cảnh báo, điểm nhấn sao chép, badge nổi bật.
* **Bề mặt trung tính:** Nền trang dùng `bg-slate-50` hoặc `bg-background`; Card dùng `bg-white` kết hợp viền mảnh `border-slate-200` và đổ bóng nhẹ `shadow-xs`.

### 2.2. Tuyệt đối cấm AI Gradients & Màu ngoại lai
* **CẤM toàn bộ gradient đa sắc:** Cấm dùng `bg-gradient-to-r`, `bg-linear-to-r`, `bg-clip-text` phối màu xanh-tím-hồng (`indigo`, `purple`, `violet`, `cyan`).
* **CẤM hardcode mã màu hex:** Không viết `bg-[#21409A]` hay `hover:bg-[#1b347d]` trực tiếp trong JSX. Toàn bộ phải quy về CSS variables và Tailwind design tokens.

---

## 3. BIỂU TƯỢNG (ICON)

* **Thư viện chuẩn:** Chỉ sử dụng duy nhất thư viện `lucide-react`.
* **Kích thước thống nhất tuyệt đối:**
  * **16px (`h-4 w-4` hoặc `size-4`):** Sử dụng bên trong Buttons, Table Cells, Badge, Input Prefix/Suffix.
  * **20px (`h-5 w-5` hoặc `size-5`):** Sử dụng trong Tiêu đề mục (`CardHeader`, `DialogHeader`, `PageHeader`).
  * **CẤM kích thước tùy tiện:** Cấm dùng `h-2.5`, `h-3`, `h-3.5` gây bóp méo, mờ icon.
* **CẤM các icon gợi liên tưởng AI:**
  * ❌ Tuyệt đối cấm các icon: `Sparkles`, `Wand`, `Wand2`, `Bot`, `Brain`, `BrainCircuit`, `Stars`, `Zap`, `Cpu`, `Atom` và các biểu tượng tương tự.
  * ❌ Không dùng gradient tím/xanh kiểu "AI" đi kèm icon.
* **Icon phải mô tả chính xác hành động hoặc đối tượng thực tế:**
  * `Plus`: Tạo mới, thêm dòng.
  * `Pencil` (hoặc `Edit`): Chỉnh sửa.
  * `Trash2`: Xóa dữ liệu.
  * `Eye`: Xem chi tiết.
  * `Download` / `UploadCloud`: Tải về / Tải lên tệp.
  * `Search`: Tìm kiếm.
* **CẤM icon trang trí vô nghĩa:** Không gắn icon trang trí vào tiêu đề Card nếu icon đó không mang giá trị nhận diện phân biệt (vd: Card "Thông tin chung" không cần gắn thêm icon bảng vẽ hay ngôi sao).

---

## 4. THÔNG BÁO (TOAST, CONFIRM, LỖI)

### 4.1. Thông báo Toast (Sonner)
* **Độ dài & Định dạng:** Tối đa **1 dòng**, chiều dài **≤ 60 ký tự**.
* **Công thức mẫu bắt buộc:**
  * Thành công: `"<Động từ> <đối tượng> thành công"` (vd: *"Lưu hồ sơ thành công"*, *"Xóa đợt đánh giá thành công"*).
  * Thất bại: `"Không thể <động từ> <đối tượng>"` (vd: *"Không thể tải danh sách cán bộ"*, *"Không thể lưu bảng điểm"*).
* **CẤM nội dung rườm rà:** Không nhồi nhét kết quả chi tiết, điểm số, hoặc các mệnh đề phức tạp vào nội dung toast.

### 4.2. Hiển thị thông báo Lỗi (Error Handling)
* **Nguyên tắc thân thiện người dùng:** Nói ngắn gọn điều gì đang bị sai và chỉ dẫn cách khắc phục.
* **CẤM rò rỉ kỹ thuật:** Tuyệt đối không hiển thị stack trace, mã lỗi HTTP (`500 Internal Server Error`), exception raw string (`NullPointerException`) hoặc mã kiến trúc backend (`ADR-010`) lên màn hình người dùng.

### 4.3. Hộp thoại xác nhận xóa (Delete Confirm Dialog)
* **Tiêu đề:** Tối đa **≤ 6 từ** (vd: *"Xác nhận xóa bản nháp?"*, *"Xóa hội đồng thẩm định?"*).
* **Nội dung:** Đúng **1 câu ngắn gọn**, nêu rõ hệ quả nếu hành động không thể hoàn tác (vd: *"Hành động này không thể hoàn tác. Dữ liệu liên quan sẽ bị xóa vĩnh viễn."*).
* **Nút bấm:** Bắt buộc gồm 2 nút chuẩn:
  * Nút phụ: `"Hủy"` (`variant="outline"`).
  * Nút chính: `"Xóa"` (`variant="destructive"`).

### 4.4. Quản lý Message tập trung (Zero Hardcode)
* **Quy tắc bắt buộc:** Toàn bộ chuỗi thông báo (toast thành công, thất bại, nội dung xác nhận modal, thông báo validate) **phải được khai báo tập trung trong `src/constants/messages.ts`**.
* **CẤM:** Không viết chuỗi string tiếng Việt hardcode rải rác bên trong các component.

---

## 5. HỆ THỐNG TYPOGRAPHY & TYPE SCALE

* **Font chữ đồng nhất:** Sử dụng `Be Vietnam Pro` cho toàn bộ văn bản và `JetBrains Mono` cho mã số, số liệu khoa học.
* **Thang đo font chữ nghiêm ngặt (Strict Type Scale):**
  * `Heading 1`: `text-2xl` (`24px` - `28px`) font-bold, `tracking-tight`.
  * `Heading 2 / Card Title`: `text-base` / `text-lg` (`16px` - `18px`) font-semibold.
  * `Body Text`: `text-sm` (`14px`) `text-slate-700` hoặc `text-slate-900`.
  * `Phụ chú thực sự cần thiết`: `text-xs` (`12px`) `text-slate-500`.
* **CẤM cỡ chữ tùy tiện siêu nhỏ:** Cấm dùng `text-[9px]`, `text-[10px]`, `text-[11px]` làm vỡ cấu trúc hiển thị và vi phạm tiếp cận người dùng (WCAG).
* **Hạn chế chữ in hoa:** Cấm dùng `uppercase tracking-widest` ở các nhãn nhỏ hoặc bảng dữ liệu, trừ viết tắt tên viết tắt cơ quan nhà nước.

---

## 6. QUY CHUẨN BẢNG DỮ LIỆU & PHÂN TRANG (DATA TABLE)

* **Bắt buộc phân trang:** Mọi bảng dữ liệu có khả năng vượt quá 10 dòng đều bắt buộc phải có phân trang (`Pagination`). Tuyệt đối không để tình trạng hardcode `size: 50` mà không có nút chuyển trang.
* **Chuẩn hóa kiến trúc DataTable:**
  * Sử dụng component dùng chung `<DataTable />` kết hợp TanStack Table và shadcn `<Table>`.
  * Không dùng thẻ HTML `<table>`, `<th>`, `<td>` nguyên thủy.
  * Bộ lọc phải được cấu hình qua `<DataTableToolbar />` để hỗ trợ linh hoạt theo từng màn hình (Search debounced, Select trạng thái, Reset bộ lọc).
* **Trạng thái bảng:** Mọi bảng phải có chung giao diện `<TableLoadingState />` (Skeleton) và `<TableEmptyState />` chuẩn mực khi không có dữ liệu.

---

## 7. MỨC ĐỘ KHAI THÁC SHADCN/UI & AN TOÀN TƯƠNG TÁC

* **Thay thế hoàn toàn phần tử nguyên thủy:**
  * Dùng `<Button variant="..." size="...">` thay cho thẻ `<button>`.
  * Dùng `<Input>` và `<Select>` thay cho thẻ `<input>` và `<select>` native.
  * Dùng `<Checkbox>` thay cho `<input type="checkbox">`.
  * Dùng `<Avatar>` có fallback chữ cái thay cho div bo tròn tự code.
* **Hộp thoại xác nhận thao tác nguy hiểm:**
  * CẤM dùng `window.confirm()`.
  * Toàn bộ thao tác xóa, nộp hồ sơ, hủy bỏ phiên phải sử dụng `<ConfirmDialog />` (xây dựng trên nền shadcn `AlertDialog`).
* **Tooltip:** Dùng Radix `<Tooltip />`, cấm tự dựng div absolute hover để tránh xung đột z-index và giật layout.
