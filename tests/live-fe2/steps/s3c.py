grp = page.get_by_role("group", name="Chọn giảng viên")
grp.get_by_role("button", name="Chọn tất cả").click(); time.sleep(0.5)
grp.get_by_role("button", name="Bỏ chọn").click(); time.sleep(0.5)
for name in ["PGS.TS. Trần Văn Hùng", "ThS. Bùi Quốc Anh", "ThS. Đỗ Thị Thanh Tâm", "ThS. Ngô Minh Khang", "ThS. Trịnh Thu Trang",
             "ThS. Vũ Hoàng Long", "ThS. Phan Ngọc Ánh", "ThS. Hồ Thị Kim Yến", "ThS. Lâm Gia Huy"]:
    grp.locator("label").filter(has_text=name).first.click(); time.sleep(0.2)
time.sleep(1); shot(page, "s3-picked")
t = text(page); i = t.find("Đã chọn"); log("Sau khi chọn: " + t[i:i+500].replace("\n"," | "))
page.get_by_role("button", name="Chia hội đồng").click()
page.wait_for_load_state("networkidle"); time.sleep(3)
shot(page, "s3-plan"); log("Phương án: " + text(page)[:1800].replace("\n"," | "))
log("Lỗi: " + str(page.errors[-5:]))
