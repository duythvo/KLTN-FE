page.get_by_role("button", name="Thêm 1 giảng viên").click(); time.sleep(0.8)
page.get_by_role("button", name="Tiếp").click(); time.sleep(2.5)
shot(page, "E1-mau1"); log("Mẫu 1: " + text(page)[:2500].replace("\n"," | "))
