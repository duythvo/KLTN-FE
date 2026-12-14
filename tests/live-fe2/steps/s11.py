import traceback
try:
    login(page, "qlkh.test")
    page.goto(BASE + "/university/councils"); page.wait_for_load_state("networkidle"); time.sleep(2)
    visible_text(page, "cấp Trường – Hội đồng 1").click(); page.wait_for_load_state("networkidle"); time.sleep(2)
    page.get_by_role("tab", name="Thành viên").click(); time.sleep(1.5); shot(page, "s11-members")
    t = text(page); i = t.find("Thành viên"); log("Thành viên: " + t[i:i+900].replace("\n"," | "))
    log("Nút: " + str([(b.inner_text(), b.get_attribute("aria-label")) for b in page.locator("main").get_by_role("button").all() if b.is_visible()][:25]))
except Exception: print(traceback.format_exc()[-1500:])
