import traceback, sys
try:
    page.keyboard.press("Escape"); time.sleep(0.5)
    row = page.locator("tr", has_text="Nền tảng chấm bài lập trình").locator("visible=true").first
    row.get_by_role("button").first.click(); time.sleep(1.5)
    d = page.get_by_role("dialog"); shot(page, "s5-gv4-dialog")
    log("Hộp chấm: " + d.inner_text()[:1500].replace("\n"," | "))
    log("Nút: " + str([b.inner_text() for b in d.get_by_role("button").all()]))
    log("radio disabled: " + str([r.is_disabled() for r in d.locator('input[type=radio]').all()][:4]))
except Exception: print(traceback.format_exc()[-1500:])
