import traceback
try:
    page.goto(BASE + "/faculty/councils"); page.wait_for_load_state("networkidle"); time.sleep(2)
    visible_text(page, "Hội đồng 1").click(); page.wait_for_load_state("networkidle"); time.sleep(2)
    page.get_by_role("button", name="Đóng hội đồng").click(); time.sleep(1.2)
    d = page.get_by_role("alertdialog") if page.get_by_role("alertdialog").count() else page.get_by_role("dialog")
    d.get_by_role("button").filter(has_text="Đóng").first.click(); time.sleep(3)
    t = text(page); log("HĐ1: " + t[:300].replace("\n"," | "))
    page.goto(BASE + "/faculty/councils"); page.wait_for_load_state("networkidle"); time.sleep(2); shot(page, "s7-councils-closed")
    log("DS HĐ: " + text(page)[text(page).find("STT"):][:600].replace("\n"," | "))
except Exception: print(traceback.format_exc()[-1500:])
