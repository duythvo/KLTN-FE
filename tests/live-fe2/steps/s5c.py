page.get_by_role("button", name="Chấm lại").click(); time.sleep(1.5)
shot(page, "s5-rescore-dialog")
if page.get_by_role("dialog").count():
    d = page.get_by_role("dialog"); log("Dialog: " + d.inner_text()[:600].replace("\n"," | "))
    if d.locator("textarea").count(): d.locator("textarea").first.fill("Điểm lệch nhiều so với hội đồng, đề nghị xem lại tiêu chí hiệu quả.")
    btns = [b for b in d.get_by_role("button").all() if b.inner_text().strip() and b.inner_text().strip() not in ("Huỷ","Hủy","Đóng")]
    log("Nút dialog: " + str([b.inner_text() for b in btns])); btns[-1].click(); time.sleep(2)
shot(page, "s5-after-rescore"); t = text(page); i = t.find("Phiếu chấm lệch"); log("Sau: " + t[i:i+500].replace("\n"," | "))
log("Lỗi: " + str(page.errors[-5:]))
