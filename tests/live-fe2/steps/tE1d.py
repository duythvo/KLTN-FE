page.get_by_role("button", name="Điền dữ liệu mẫu").click(); time.sleep(1.5)
def lab(l, v):
    f = page.get_by_label(l, exact=False)
    if f.count(): f.first.fill(v); return True
    return False
log("kính gửi: " + str(lab("Kính gửi", "Hội đồng sáng kiến Trường Đại học Công nghiệp TP. Hồ Chí Minh")))
lab("Chủ đầu tư tạo ra sáng kiến", "Khoa Công nghệ thông tin")
lab("Các điều kiện cần thiết để áp dụng sáng kiến", "Phòng học có camera IP, máy chủ GPU tại Trung tâm Dữ liệu, tài khoản LMS của giảng viên.")
lab("Đánh giá lợi ích thu được", "Giảm 90% thời gian điểm danh mỗi buổi (từ 10 phút xuống dưới 1 phút), dữ liệu chuyên cần đồng bộ tự động lên LMS, hạn chế điểm danh hộ.")
shot(page, "E1-mau1-filled")
errs = page.locator("[role=alert], .text-red-600, .text-destructive").all_inner_texts(); log("lỗi form: " + str(errs[:5]))
page.get_by_role("button", name="Tiếp").last.click(); time.sleep(2.5)
shot(page, "E1-mau2"); log("Mẫu 2: " + text(page)[:1800].replace("\n"," | "))
