import traceback
try:
    login(page, "qlkh.test")
    page.goto(BASE + "/councils/plan?level=TRUONG"); page.wait_for_load_state("networkidle"); time.sleep(2)
    page.get_by_label("Đợt").first.click(); time.sleep(0.5)
    page.get_by_role("option", name="[Test AI case 9] Đợt thử kiểm tra bản nháp 11/12").click()
    page.wait_for_load_state("networkidle"); time.sleep(3); shot(page, "s9-people")
    t = text(page); log("Trường: " + t[t.find("sáng kiến →")-5:][:300].replace("\n"," | "))
    grp = page.get_by_role("group", name="Chọn giảng viên")
    log("Ứng viên: " + grp.inner_text()[:1200].replace("\n"," | "))
except Exception: print(traceback.format_exc()[-1500:])
log("Lỗi: " + str(page.errors[-5:]))
