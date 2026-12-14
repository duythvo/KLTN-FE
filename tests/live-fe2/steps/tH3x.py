import re
page.goto(BASE + "/faculty/innovations"); page.wait_for_load_state("networkidle"); time.sleep(2)
page.get_by_role("button", name=re.compile("Xuất Excel")).first.click(); time.sleep(1)
log("sau bấm Xuất Excel: " + text(page)[150:400].replace("\n"," | ") + " | ô chọn: " + str(page.locator("main table input[type=checkbox], main table [role=checkbox]").count()))
cbs = page.locator("main table tbody [role=checkbox], main table tbody input[type=checkbox]").all()
for c in cbs[3:5]: c.click(); time.sleep(0.2)
with page.expect_download(timeout=30000) as dl:
    page.get_by_role("button", name=re.compile("Tải Excel|Xuất|Tải")).filter(has_text=re.compile("Excel|Xuất|2")).last.click()
p = dl.value.path(); import shutil; shutil.copy(p, "data/H3-export.xlsx"); log("H3 file: " + dl.value.suggested_filename)
