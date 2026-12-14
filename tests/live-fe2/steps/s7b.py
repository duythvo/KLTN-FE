import traceback
try:
    d = page.get_by_role("alertdialog") if page.get_by_role("alertdialog").count() else page.get_by_role("dialog")
    log("Các nút: " + str([(b.inner_text(), b.get_attribute("aria-label")) for b in d.get_by_role("button").all()]))
    d.get_by_role("button").filter(has_text="Đóng").first.click(); time.sleep(3)
    shot(page, "s7-closed"); log("Sau đóng: " + text(page)[:700].replace("\n"," | "))
    page.get_by_role("tab", name="Kết quả thẩm định").click(); time.sleep(1.5)
    t = text(page); i = t.find("Ứng dụng di động"); log("Bài 70đ: " + t[max(0,i-50):i+250].replace("\n"," | "))
    i = t.find("Bảng điều khiển"); log("Bài chỉ theo dõi: " + t[max(0,i-20):i+200].replace("\n"," | "))
except Exception: print(traceback.format_exc()[-1500:])
log("Lỗi: " + str(page.errors[-5:]))
