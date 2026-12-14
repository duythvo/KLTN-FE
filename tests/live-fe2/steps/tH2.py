import re
page.get_by_role("button", name=re.compile("Chọn tất cả")).first.click(); time.sleep(0.5)
page.get_by_role("button", name="Lập biên bản").click(); time.sleep(4)
shot(page, "H2-form"); log("Form: " + text(page)[:2000].replace("\n"," | "))
