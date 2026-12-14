row = page.locator("tr", has_text="Nền tảng chấm bài lập trình").locator("visible=true").first
row.get_by_role("button", name="Chấm điểm").click(); time.sleep(2.5)
shot(page, "s4-score-dialog")
d = page.get_by_role("dialog"); log("Dialog: " + d.inner_text()[:2500].replace("\n"," | "))
log("inputs: " + str([(i.get_attribute("aria-label") or i.get_attribute("name") or i.get_attribute("type"), i.get_attribute("max")) for i in d.locator("input, textarea").all()][:30]))
