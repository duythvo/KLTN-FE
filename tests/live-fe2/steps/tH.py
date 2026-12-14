import re
login(page, "tk.cntt.test")
page.goto(BASE + "/faculty/innovations"); page.wait_for_load_state("networkidle"); time.sleep(2.5)
log("H1 ô chọn trước khi bấm: " + str(page.locator("main table input[type=checkbox], main table [role=checkbox]").count()))
shot(page, "H1-before")
page.get_by_role("button", name=re.compile("Biên bản họp")).first.click(); time.sleep(1)
log("H1 ô chọn sau khi bấm: " + str(page.locator("main table input[type=checkbox], main table [role=checkbox]").count()))
shot(page, "H1-after"); log("Trang: " + text(page)[:900].replace("\n"," | "))
