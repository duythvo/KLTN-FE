import importlib, live; importlib.reload(live); from live import *
login(page, "gv4.cntt.test"); time.sleep(2)
page.locator("#notification-bell").click(); time.sleep(2); shot(page, "s5-gv4-bell")
log("Chuông gv4: " + page.get_by_role("menu").inner_text()[:500].replace("\n"," | ")); page.keyboard.press("Escape")
to_my_council(page); shot(page, "s5-gv4-council")
t = text(page); i = t.find("Được giao"); log("Thống kê: " + t[i-10:i+250].replace("\n"," | "))
row = page.locator("tr", has_text="Nền tảng chấm bài lập trình").locator("visible=true").first
log("Dòng: " + row.inner_text().replace("\n"," | "))
b = row.get_by_role("button").first; log("Nút: " + b.inner_text()); b.click(); time.sleep(1.5)
d = page.get_by_role("dialog"); log("Hộp chấm: " + d.inner_text()[:400].replace("\n"," | ")); shot(page, "s5-gv4-dialog")
page.keyboard.press("Escape"); time.sleep(0.5)
score_ui(page, "Nền tảng chấm bài lập trình", "good")
page.reload(); page.wait_for_load_state("networkidle"); time.sleep(2); to_my_council(page)
row = page.locator("tr", has_text="Nền tảng chấm bài lập trình").locator("visible=true").first
log("Sau chấm lại: " + row.inner_text().replace("\n"," | "))
log("Lỗi: " + str(page.errors[-5:]))
