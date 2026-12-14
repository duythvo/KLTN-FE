import traceback
try:
    page.get_by_role("button", name="Thêm thành viên").click(); time.sleep(1.5)
    d = page.get_by_role("dialog"); shot(page, "s11-add-dialog"); log("Thêm: " + d.inner_text()[:600].replace("\n"," | "))
    log("controls: " + str([(c.get_attribute("role"), c.get_attribute("aria-label"), c.inner_text()[:30]) for c in d.locator("button, input, [role=combobox]").all()][:12]))
except Exception: print(traceback.format_exc()[-1500:])
