import traceback
try:
    page.goto(BASE + "/faculty/councils"); page.wait_for_load_state("networkidle"); time.sleep(2)
    visible_text(page, "Hội đồng 2").click(); page.wait_for_load_state("networkidle"); time.sleep(2)
    page.get_by_role("button", name="Đóng hội đồng").click(); time.sleep(1.2)
    d = page.get_by_role("dialog") if page.get_by_role("dialog").count() else page.get_by_role("alertdialog")
    log("Dialog: " + d.inner_text()[:700].replace("\n"," | ")); shot(page, "s7-close-dialog")
    btns = [b for b in d.get_by_role("button").all() if b.inner_text().strip() not in ("Huỷ","Hủy","Đóng","")]
    log("Nút: " + str([b.inner_text() for b in btns])); btns[-1].click(); time.sleep(3)
    shot(page, "s7-closed"); log("Sau đóng: " + text(page)[:900].replace("\n"," | "))
    page.get_by_role("tab", name="Kết quả thẩm định").click(); time.sleep(1.5)
    t = text(page); i = t.find("Ứng dụng di động"); log("Bài 70đ: " + t[max(0,i-50):i+250].replace("\n"," | "))
except Exception: print(traceback.format_exc()[-1500:])
log("Lỗi: " + str(page.errors[-5:]))
