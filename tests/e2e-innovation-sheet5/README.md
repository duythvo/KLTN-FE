# Test lại sheet 5_NopSangKien (local)

Chạy trên máy local: BE :8080 trỏ Postgres local (`kltn-postgres`), FE :5173, `APP_TEST_TOOLS_ENABLED=true`,
tài khoản `*.test` + `admin` dùng chung mật khẩu `SK_TEST_PASSWORD` (seed: `SEED_TEST_DATA=true`).

```
python -I -X utf8 setup.py    # Mẫu 1 có Bảng 2 lấy theo tác giả + đợt "[E2E] Đợt sáng kiến kiểm thử UI" đang nhận hồ sơ
python -I -X utf8 run_sk.py   # chạy SK-01…SK-28, ghi results.json + ảnh vào shots/
```
Script dời lịch đợt bằng `/api/test-tools/.../jump` và tạo dữ liệu `[E2E]` — chỉ dùng trên DB local.

SK-13 dùng đợt riêng "[E2E] Đợt SK-13 ô tự tính" (Mẫu 2 thêm 2 ô điểm + ô tổng tự cộng; mẫu của đợt đang hoạt động bị khoá nên phiên bản này được thêm lúc đợt còn Nháp).
SK-27 tạo đợt đánh giá viên chức [E2E] 2027-2028 (GĐ1), ghi 12 tháng loại A cho gv7 và đặt sáng kiến của gv7 sang FINAL_APPROVED bằng SQL (luồng hội đồng Khoa → Trường → công bố đã kiểm ở sheet khác).
