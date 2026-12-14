import os
page.goto(BASE + "/innovation-rounds/recognition"); page.wait_for_load_state("networkidle"); time.sleep(2)
cb = page.locator("main table thead [role=checkbox], main table thead input[type=checkbox]")
cb.first.click() if cb.count() else [c.click() for c in page.locator("main table tbody [role=checkbox]").all()]
time.sleep(0.5)
page.get_by_role("button", name="Công bố").last.click(); time.sleep(1)
d = page.get_by_role("dialog"); log("hộp: " + d.inner_text()[:500].replace("\n"," | "))
log("ô: " + str([(i.get_attribute("id"), i.get_attribute("type")) for i in d.locator("input").all()]))
