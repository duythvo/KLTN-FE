import traceback
try:
    d = page.get_by_role("dialog")
    d.get_by_text("-- Tìm và chọn nhân sự --").click(); time.sleep(0.8)
    page.keyboard.type("Trần Văn Hùng"); time.sleep(1.2); shot(page, "s11-search")
    opts = page.get_by_role("option").all(); log("Kết quả tìm: " + str([o.inner_text().replace("\n"," ") for o in opts][:6]))
    page.get_by_role("option").filter(has_text="Trần Văn Hùng").first.click(); time.sleep(0.5)
    d.get_by_role("combobox").click(); time.sleep(0.5)
    log("Vai trò: " + str([o.inner_text() for o in page.get_by_role("option").all()]))
    page.get_by_role("option").filter(has_text="Chủ tịch").first.click(); time.sleep(0.5)
    d.get_by_role("button", name="Xác nhận thêm").click(); time.sleep(2.5)
    shot(page, "s11-added"); t = text(page); i = t.find("Danh sách thành viên"); log("Sau thêm: " + t[i:i+500].replace("\n"," | "))
except Exception: print(traceback.format_exc()[-1500:])
log("Lỗi: " + str(page.errors[-3:]))
