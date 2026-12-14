# Kịch bản test toàn hệ thống trên fe2 — 2026-12-14

Môi trường: https://fe2.rushcord.click (API https://api.rushcord.click), DB fe2 đã dọn sạch dữ liệu sáng kiến (sao lưu: `KLTN-BE/backups/fe2-2026-12-14/`, bản FULL trên server `df33cc7e…`).
Mật khẩu chung các tài khoản test: biến `LIVE_TEST_PASSWORD` của `tests/live-fe2/live.py` (không ghi ở đây).
Ký hiệu: ✓ = thao tác hợp lệ phải thành công; ✗ = phải bị chặn với thông báo rõ ràng. Cột KQ: PASS / FAIL (mã lỗi trong `live-test-bugs-2026-12-14.md`) / SKIP.

## Vai trò dùng khi test

| Vai trò | Tài khoản |
|---|---|
| Quản trị hệ thống | `admin` |
| Phòng QLKH | `qlkh.test` |
| Quản trị khoa CNTT | `tk.cntt.test` |
| Quản trị khoa Cơ khí / Điện – Điện tử | `qtk.ck.test`, `qtk.ddt.test` (tạo ở A2) |
| Giảng viên CNTT | `gv1.cntt.test` … `gv8.cntt.test` |
| Giảng viên Cơ khí / Điện | `gv1.ck.test`… / `gv1.ddt.test`… (tạo ở A2) |
| Hội đồng Trường (BGH) | `cthd.test`, `tvhd1.test` … `tvhd3.test` |

## Lịch các đợt

| Đợt | Mục đích | Quyết định | Lịch (giai đoạn) |
|---|---|---|---|
| Đợt 1 – Năm học 2025-2026 | Chạy hết vòng đời, để lại làm demo "đã kết thúc" | 142/QĐ-ĐHCN (đã có) | Nộp → Chấm Khoa → Chấm Trường → Công bố; nhảy giai đoạn bằng công cụ test |
| Đợt 1 – Năm học 2026-2027 | Demo "đang chấm cấp Khoa" | Quyết định mới tạo ở B1 | Nộp 15/12–24/12, Chấm Khoa 25/12–05/01, Chấm Trường 06/01–15/01, Công bố 16/01–25/01 |
| [Kiểm thử] Đợt ca lỗi | Ca ✗ về ngày, xoá, nộp ngoài hạn | 142 | tuỳ ca; xoá cuối buổi |

## A. Master data
| Mã | Vai trò | Bước | Mong đợi | KQ |
|---|---|---|---|---|
| A1 | admin | Mở Đơn vị | Có đủ khoa CNTT, Cơ khí, Điện – Điện tử, BGH, Phòng QLKH | |
| A2 | admin | Người dùng → Nhập Excel: 1 quản trị khoa + 4 GV cho Cơ khí và Điện – Điện tử | Báo tạo 10 tài khoản, danh sách hiện đúng khoa / vai trò | |
| A3 | admin | Nhập lại cùng file | ✗ Từng dòng báo "Mã cá nhân đã có tài khoản", không tạo gì | |
| A4 | admin | Khoá rồi mở lại một GV; GV bị khoá đăng nhập | ✗ khi khoá không đăng nhập được; ✓ mở lại đăng nhập được | |

## B. Quyết định & thang điểm
| Mã | Vai trò | Bước | Mong đợi | KQ |
|---|---|---|---|---|
| B1 | qlkh | Tạo quyết định mới "215/QĐ-ĐHCN" năm 2026: tiêu đề, ngày ban hành, đính PDF, hướng dẫn soạn, thang điểm 3 tiêu chí (tổng 100), ngưỡng đạt | Lưu được, thẻ quyết định hiện chip PDF | |
| B2 | qlkh | Tạo lại số 215/QĐ-ĐHCN | ✗ báo trùng số | |
| B3 | qlkh | Thang điểm tổng ≠ 100 / không có tiêu chí | ✗ báo lỗi, không lưu | |
| B4 | qlkh | Nút "?" Hướng dẫn: mở, đọc, đóng | Đóng được bằng nút X / Esc | |

## C. Tạo đợt (wizard)
| Mã | Vai trò | Bước | Mong đợi | KQ |
|---|---|---|---|---|
| C1 | qlkh | Tạo đợt mới, bước 1 nhập ngày kết thúc trước ngày bắt đầu | ✗ báo ngày không hợp lệ | |
| C2 | qlkh | Giai đoạn Chấm Khoa bắt đầu trước khi Nộp kết thúc | ✗ báo chồng thời gian | |
| C3 | qlkh | Giai đoạn kết thúc sau ngày kết thúc đợt | ✗ | |
| C4 | qlkh | Bỏ giai đoạn Công bố | ✗ thiếu loại giai đoạn | |
| C5 | qlkh | Đợt 2026-2027, bước 2 chọn quyết định 215 vừa tạo → hiện phần tóm tắt; bấm Tuỳ chỉnh xem được thang điểm | ✓ | |
| C6 | qlkh | Đợt 2025-2026 chọn quyết định có sẵn 142 | ✓ | |
| C7 | qlkh | Tạo đợt cùng tên, cùng năm học với đợt đã có | ✗ báo trùng tên | |
| C8 | qlkh | Đợt khác tên, thời gian chồng đợt khác | ✓ cho phép (xoá ở cuối) | |
| C9 | qlkh | Kích hoạt khi chưa có Mẫu 1/2 | ✗ báo thiếu mẫu | |
| C10 | qlkh | Gắn Mẫu 1/2 từ thư viện → Kích hoạt | ✓ đợt ACTIVE | |
| C11 | qlkh | Gia hạn: lùi ngày kết thúc Nộp; thử kéo ngày kết thúc sớm hơn | ✓ lùi được; ✗ kéo sớm hơn | |
| C12 | qlkh | Tổng quan đợt: chỉ có nút "Tạo đợt mới", "Chuyển giai đoạn" ở dòng giai đoạn | ✓ | |

## D. Lịch khoa
| Mã | Vai trò | Bước | Mong đợi | KQ |
|---|---|---|---|---|
| D1 | tk.cntt | Đặt lịch khoa Nộp→Chấm trong khung đợt | ✓ | |
| D2 | tk.cntt | Đặt lịch ra ngoài khung | ✗ báo lịch phải nằm trong khung | |
| D3 | tk.cntt | Chuyển khoa sang Chấm, gia hạn Nộp → GV nộp trễ | Bài nộp trễ tự vào hội đồng khoa đang mở | |

## E. Nộp sáng kiến
| Mã | Vai trò | Bước | Mong đợi | KQ |
|---|---|---|---|---|
| E1 | gv | Tạo sáng kiến: điền Mẫu 1, Mẫu 2, thêm đồng tác giả, xem PDF | Lưu nháp; Mẫu tạo đúng file | |
| E2 | gv | AI xem trước trùng (bản nháp) | Có kết quả, đếm lượt/ngày | |
| E3 | gv | Nộp | Trạng thái chờ Khoa; thông báo cho quản trị khoa | |
| E4 | gv | Xoá nháp của mình | ✓ | |
| E5 | gv | Xoá bài đã nộp | ✗ | |
| E6 | gv | Nộp vào đợt chưa mở / đã qua Nộp | ✗ báo hết hạn nộp | |
| E7 | gv | "Sáng kiến của tôi": số đếm khớp bảng; lọc đợt / loại | ✓ | |
| E8 | đồng tác giả | Thấy bài mình là đồng tác giả | ✓ | |

## F. AI kiểm tra trùng
| Mã | Vai trò | Bước | Mong đợi | KQ |
|---|---|---|---|---|
| F1 | gv | Nộp bài gần giống bài đã nộp trước | Bài trước nằm trong top tương tự | |
| F2 | gv / tk | Bấm So sánh | Đoạn giống tô đỏ | |
| F3 | qlkh | Quét trùng toàn đợt | Có cặp nghi trùng | |

## G. Hội đồng Khoa
| Mã | Vai trò | Bước | Mong đợi | KQ |
|---|---|---|---|---|
| G1 | tk.cntt | Thành lập hội đồng (/councils/plan): chọn GV (kể cả chính mình), chia sáng kiến | ✓ người lập được ngồi hội đồng | |
| G2 | tk.cntt | Thêm tác giả của một bài vào hội đồng chấm bài đó | Chỉ cảnh báo, vẫn cho | |
| G3 | tk.cntt | Chuyển thành viên sang hội đồng khác | ✓ | |
| G4 | gv (thành viên) | Chấm điểm từng tiêu chí | ✓ tổng điểm đúng | |
| G5 | gv | Chấm lệch mạnh | Người lập nhận cảnh báo; yêu cầu chấm lại / chấp nhận kèm lý do | |
| G6 | gv | Chấm khi chưa tới giai đoạn Chấm | ✗ | |
| G7 | tk.cntt | Kết thúc chấm khoa | Bài đạt ngưỡng → chờ Trường; chưa đạt → Khoa không đạt | |

## H. Mẫu 3 – Biên bản họp đơn vị
| Mã | Vai trò | Bước | Mong đợi | KQ |
|---|---|---|---|---|
| H1 | tk.cntt | Danh sách sáng kiến khoa: chưa có ô chọn; bấm "Biên bản họp (Mẫu 3)" mới có ô chọn | ✓ | |
| H2 | tk.cntt | Chọn tất cả → lập biên bản, điền nội dung → tạo | File lưu; Xem PDF tab mới; tải Word / PDF | |
| H3 | tk.cntt | Xuất Excel (đã chọn) | File .xlsx đúng cột | |
| H4 | qtk.ck | Trang biên bản không thấy biên bản của CNTT | ✓ | |

## I. Hội đồng Trường
| Mã | Vai trò | Bước | Mong đợi | KQ |
|---|---|---|---|---|
| I1 | qlkh | Thành lập HĐ Trường với GV BGH | ✓ | |
| I2 | cthd / tvhd | Chấm theo tiêu chí | ✓ | |
| I3 | qlkh | Duyệt / không duyệt | Bài → Trường duyệt / không duyệt | |

## J. Công bố
| Mã | Vai trò | Bước | Mong đợi | KQ |
|---|---|---|---|---|
| J1 | qlkh | Tới giai đoạn Công bố | Không có bài nào tự chuyển Công nhận | |
| J2 | qlkh | Mẫu 4 / Mẫu 5 của đợt | Mẫu 5 có điểm từng tiêu chí + tổng | |
| J3 | qlkh | Công bố sáng kiến: chọn nhiều bài Trường duyệt, số QĐ, ngày ký, PDF | Bài → Được công nhận; tác giả nhận thông báo | |
| J4 | qlkh | Cùng số QĐ trong năm | ✗ | |
| J5 | qlkh | Ngày ký trong tương lai | ✗ | |
| J6 | qlkh | File không phải PDF | ✗ | |

## K. Phân quyền & chung
| Mã | Vai trò | Bước | Mong đợi | KQ |
|---|---|---|---|---|
| K1 | gv | Mở /users, /innovation-rounds, /system-backup | ✗ không truy cập được | |
| K2 | mọi vai trò | Dashboard | Số liệu đúng vai trò | |
| K3 | gv | Chuông thông báo | Có thông báo nộp / kết quả / công nhận | |
| K4 | admin | Sao lưu hệ thống | Bản FULL hoàn tất | |

## Kết quả (chạy 14/12/2026, 15:36–16:20, trên fe2)

Tổng **58 ca**: 54 đạt, 1 lỗi chức năng (E8, đã sửa), 1 đúng theo thiết kế (B2), 1 đổi cách test (G3), 1 bỏ qua (J4). Phát hiện 11 vấn đề (L01–L12, không có L03), chi tiết ở `live-test-bugs-2026-12-14.md`. Ảnh chụp: `tests/live-fe2/shots/`.

| Nhóm | Kết quả | Ghi chú |
|---|---|---|
| A. Master data | A1–A4 đạt | Nhập Excel 10 tài khoản Cơ khí / Điện; nhập lại bị chặn từng dòng; khoá thì không đăng nhập được (thông báo chưa rõ → L01, đã sửa) |
| B. Quyết định | B1, B3, B4 đạt; B2 theo thiết kế | Cho trùng số QĐ là cố ý (nút "Sao chép" tạo bộ sửa đổi cùng số). Thông báo thiếu tiêu chí nói "Đợt" → L02, đã sửa |
| C. Tạo đợt | C1–C12 đạt | Wizard chặn ngày chồng / vượt khung / thiếu Công bố; API chặn trùng tên, 2 hạn chót, thiếu Mẫu 1/2; gia hạn chỉ lùi; xoá đợt có hồ sơ bị chặn. Wizard chỉ cho chọn năm học hiện tại trở đi |
| D. Lịch khoa | D1–D3 đạt | Gia hạn nộp khi đang chấm → bài nộp trễ tự vào HĐ khoa Điện |
| E. Nộp sáng kiến | E1–E8 chạy; E8 lỗi → L07 (đã sửa) | Đồng tác giả không thấy bài trong "Sáng kiến của tôi". Link tệp đính kèm trong file Word sai site → L06 (cấu hình) |
| F. AI trùng | F1–F3 đạt sau khi đồng bộ | AI fe2 dùng nhầm CSDL dev → L04 (cấu hình); công bố không cập nhật kho AI → L12 (đã sửa) |
| G. HĐ Khoa | G1, G2, G4–G7 đạt; G3 đổi | Người lập ngồi HĐ, tác giả chỉ cảnh báo, chấm lệch → yêu cầu chấm lại → thông báo → chấm lại → duyệt. Chuyển thành viên chỉ có ở bước tinh chỉnh trước khi tạo; chuyển bài sang HĐ khoa khác bị chặn. Chủ tịch mặc định là ThS. tác giả → L08 (đã sửa) |
| H. Mẫu 3 | H1–H4 đạt | Ô chọn chỉ hiện sau khi bấm; PDF 3 trang đủ 5 khối; Excel đủ cột; khoa khác không xem / tải được. Mẫu 3/4/5 gốc gõ "CÔNG NGHỆP" → L09 (đã sửa, đẩy v5/v6/v8) |
| I. HĐ Trường | I1–I3 đạt | Danh sách không tự làm mới sau khi tạo → L10 (đã sửa). Bài "không chấm điểm" không có đường tới công nhận → **L11 cần chốt nghiệp vụ** |
| J. Công bố | J1–J3, J5, J6 đạt; J4 bỏ qua | Không tự công bố; Mẫu 5 có điểm từng tiêu chí; QĐ 1268 công bố 4 bài, tác giả nhận thông báo. J4 (trùng số QĐ) có test đơn vị, trên fe2 không còn bài để thử |
| K. Phân quyền & chung | K1–K4 đạt | GV mở trang quản trị bị đưa về dashboard; dashboard QLKH đúng số liệu; chuông thông báo; sao lưu FULL |

## Dữ liệu demo để lại trên fe2

| Đợt | Trạng thái | Nội dung |
|---|---|---|
| Đợt 1 - Năm học 2026-2027 (QĐ 142) | Đã kết thúc (16/11–13/12) | 10 bài: 4 được công nhận theo QĐ 1268/QĐ-ĐHCN (kèm PDF), 4 Khoa không đạt, 1 Trường không duyệt, 1 không chấm điểm. 3 HĐ Khoa + 1 HĐ Trường đã đóng; biên bản Mẫu 3 của CNTT; Mẫu 5 |
| Đợt 2 - Năm học 2026-2027 (QĐ 215, PDF) | Đang Chấm cấp Khoa | 7 bài đã nộp + 1 nháp (gv1.cntt); 3 HĐ Khoa đang chấm dở (CNTT còn bài "Chatbot hỗ trợ tư vấn…" chưa ai chấm để demo chấm trực tiếp, có phiếu lệch để demo xử lý); bài Chatbot mới bị AI xếp gần trùng bài đã công nhận ở Đợt 1 |

Tài khoản demo (mật khẩu chung của tài khoản test):

| Vai trò | Tài khoản |
|---|---|
| Quản trị hệ thống | `admin` |
| Phòng QLKH | `qlkh.test` |
| Quản trị khoa CNTT / Cơ khí / Điện | `tk.cntt.test`, `qtk.ck.test`, `qtk.ddt.test` |
| Giảng viên (tác giả) | `gv1.cntt.test` (có bài được công nhận + 1 nháp), `gv3.cntt.test` (bài trùng AI), `gv1.ck.test`, `gv1.ddt.test` |
| Hội đồng Trường | `cthd.test` (Chủ tịch), `tvhd1.test`…`tvhd3.test` |

Ghi chú: `tv_hoidong`, `qtv_khoa`, `giangvien`, `superadmin`, `qtv_qlkh`, `01003002`, `02001001`, `00000001` dùng mật khẩu riêng (không phải mật khẩu chung) nên không dùng trong kịch bản.
