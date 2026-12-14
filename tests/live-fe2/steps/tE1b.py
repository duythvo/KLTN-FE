import re
page.get_by_role("button", name="Hướng dẫn").first.click(); time.sleep(1)
d = page.get_by_role("dialog"); log("B4 hướng dẫn: " + (d.first.inner_text()[:250].replace("\n"," | ") if d.count() else "KHÔNG MỞ")); shot(page, "B4-guide")
x = d.get_by_role("button", name=re.compile("Close|Đóng")) if d.count() else None
(x.first.click() if x and x.count() else page.keyboard.press("Escape")); time.sleep(0.6)
log("B4 sau đóng còn dialog: " + str(page.get_by_role("dialog").count()))
page.locator("main input").first.fill("Hệ thống điểm danh sinh viên bằng nhận diện khuôn mặt tích hợp LMS")
page.get_by_text("Có chấm điểm", exact=True).click()
s = page.get_by_label("Tìm giảng viên làm đồng tác giả"); s.fill("Thanh Tâm"); time.sleep(2)
opts = page.get_by_role("option"); log("gợi ý đồng tác giả: " + str(opts.all_inner_texts()[:5]))
if opts.count(): opts.first.click(); time.sleep(0.8)
shot(page, "E1-step0-filled"); log("Sau điền: " + text(page)[200:900].replace("\n"," | "))
