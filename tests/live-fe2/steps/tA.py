import os
login(page, "admin")
page.goto(BASE + "/departments"); page.wait_for_load_state("networkidle"); time.sleep(1)
t = text(page); log("A1 khoa: " + ", ".join(k for k in ["Công nghệ thông tin","Cơ khí","Điện - Điện tử","Ban Giám hiệu","Quản lý khoa học"] if k in t)); shot(page, "A1-departments")
page.goto(BASE + "/users"); page.wait_for_load_state("networkidle"); time.sleep(1)
page.get_by_role("button", name="Nhập từ Excel").click(); time.sleep(0.5)
f = os.path.join(os.path.dirname(live.__file__) if 'live' in dir() else ".", "data", "nguoi-dung-ck-ddt.xlsx")
page.set_input_files("#import-file", os.path.abspath("data/nguoi-dung-ck-ddt.xlsx"))
page.fill("#import-password", PW)
d = page.get_by_role("dialog"); d.get_by_role("button").filter(has_text="Nhập").last.click(); time.sleep(4)
log("A2: " + d.inner_text()[-500:].replace("\n"," | ")); shot(page, "A2-import")
d.get_by_role("button").filter(has_text="Nhập").last.click() if d.get_by_role("button").filter(has_text="Nhập").last.is_enabled() else None
time.sleep(4); log("A3: " + d.inner_text()[-600:].replace("\n"," | ")); shot(page, "A3-import-again")
log("errors: " + str(page.errors[-5:]))
