import traceback
try:
    grp = page.get_by_role("group", name="Chọn giảng viên")
    grp.get_by_role("button", name="Chọn tất cả").click(); time.sleep(0.4); grp.get_by_role("button", name="Bỏ chọn").click(); time.sleep(0.4)
    for n in ["PGS.TS. Lê Minh Quang", "TS. Lý Quốc Bảo", "TS. Phạm Thanh Tùng", "TS. Đặng Thị Mai", "ThS. Võ Văn Khoa", "Nguyễn Thị Thu Hà"]:
        grp.locator("label").filter(has_text=n).first.click(); time.sleep(0.15)
    page.fill("#plan-count", "2"); time.sleep(0.5); shot(page, "s9-picked")
    page.get_by_role("button", name="Chia hội đồng").click(); page.wait_for_load_state("networkidle"); time.sleep(3)
    shot(page, "s9-plan"); log("Phương án: " + str([x.inner_text().replace("\n"," ") for x in page.get_by_role("tab").all()]))
    page.locator("summary", has_text="Hợp lệ").or_(page.locator("summary", has_text="cần xem")).first.click(); time.sleep(0.8)
    t = text(page); i = t.find("Chia đều"); log("Kiểm tra: " + t[i:i+600].replace("\n"," | ")); page.keyboard.press("Escape")
    page.locator("summary").filter(has_text="Hợp lệ").or_(page.locator("summary").filter(has_text="cần xem")).first.click()
    page.get_by_role("button").filter(has_text="Tạo 2 hội đồng").click(); page.wait_for_load_state("networkidle"); time.sleep(3)
    shot(page, "s9-created"); log("URL " + page.url); log(text(page)[text(page).find("STT"):][:700].replace("\n"," | "))
except Exception: print(traceback.format_exc()[-1500:])
log("Lỗi: " + str(page.errors[-3:]))
