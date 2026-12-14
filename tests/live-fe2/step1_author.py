from live import *
with sync_playwright() as p:
    b = browser(p)
    page = login(b, "gv1.cntt.test")
    shot(page, "s1-dashboard"); log("Dashboard: " + text(page)[:300].replace("\n", " | "))
    page.goto(BASE + "/innovations"); page.wait_for_load_state("networkidle"); time.sleep(1.5)
    shot(page, "s1-my-innovations"); log("Danh sách: " + text(page)[:600].replace("\n", " | "))
    visible_text(page, "Ứng dụng chatbot AI").click()
    page.wait_for_load_state("networkidle"); time.sleep(2)
    shot(page, "s1-detail"); log("Chi tiết: " + text(page)[:900].replace("\n", " | "))
    for tab in ["Nội dung form", "Tài liệu", "Nhận xét đánh giá"]:
        t = page.get_by_role("tab", name=tab)
        if t.count(): t.first.click(); time.sleep(1.5); shot(page, "s1-tab-" + tab.replace(" ", "_")); log(f"Tab {tab}: " + text(page)[-400:].replace("\n", " | "))
    log("Lỗi console/5xx: " + str(page.errors[:8]))
    time.sleep(1)
