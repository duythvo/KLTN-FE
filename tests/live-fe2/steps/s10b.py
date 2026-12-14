import traceback
try:
    d = page.get_by_role("dialog"); shot(page, "s10-disabled-save")
    log("Dialog: " + d.inner_text()[:300].replace("\n"," | ") + " ... " + d.inner_text()[-700:].replace("\n"," | "))
    log("radios checked: " + str([r.is_checked() for r in d.locator('input[type=radio]').all()]))
    log("textareas: " + str([t.input_value()[:30] for t in d.locator("textarea").all()]))
except Exception: print(traceback.format_exc()[-1500:])
