import re
exec(open("steps/wiz.py", encoding="utf-8").read())
page.keyboard.press("Escape"); time.sleep(0.3)
phase(3, ptype="Công bố", start="2027-01-04", end="2027-01-10"); page.locator("#phase-name").fill("Công bố kết quả")
log("Lịch: " + page.locator("section[aria-labelledby=phase-list-heading]").inner_text()[:600].replace("\n"," | "))
log("Lỗi: '" + step3_error() + "' Tiếp theo bật=" + str(next_btn().is_enabled())); shot(page, "C-step3-ok")
next_btn().click(); time.sleep(1.5)
log("Bước 4: " + text(page)[300:900].replace("\n"," | ")); shot(page, "C-step4")
