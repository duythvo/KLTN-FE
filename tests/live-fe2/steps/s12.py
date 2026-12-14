import traceback
try:
    page.keyboard.press("Escape"); time.sleep(0.5)
    page.goto(BASE + "/university/councils"); page.wait_for_load_state("networkidle"); time.sleep(2); shot(page, "s12-uni-list")
    visible_text(page, "cấp Trường – Hội đồng 2").click(); page.wait_for_load_state("networkidle"); time.sleep(2.5); shot(page, "s12-uni-overview")
    log("Tổng quan: " + text(page)[:700].replace("\n"," | "))
    for tab in ["Sáng kiến", "Kết quả thẩm định", "Phiếu lệch"]:
        page.get_by_role("tab", name=tab).first.click(); time.sleep(1.5); shot(page, "s12-uni-" + tab.replace(" ", "_"))
        t = text(page); log(f"[{tab}] " + t[t.find(tab):][:700].replace("\n"," | "))
    page.goto(BASE + "/university/councils?tab=results"); page.wait_for_load_state("networkidle"); time.sleep(2); shot(page, "s12-uni-results")
    log("Kết quả HĐ Trường: " + text(page)[:600].replace("\n"," | "))
except Exception: print(traceback.format_exc()[-1200:])
