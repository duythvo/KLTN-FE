page.get_by_label("Đợt").first.click(); time.sleep(0.5)
page.get_by_role("option").filter(has_text="Đợt 1 - Năm học 2026-2027").first.click(); time.sleep(2.5)
shot(page, "G1-plan-step1"); log("Plan: " + text(page)[:2500].replace("\n"," | "))
log("controls: " + str([(e.get_attribute("aria-label") or e.get_attribute("id") or e.inner_text()[:30]) for e in page.locator("main button, main input, main [role=combobox], main [role=checkbox]").all()][:80]))
