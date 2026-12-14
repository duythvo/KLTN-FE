login(page, "tk.cntt.test")
page.goto(BASE + "/councils/plan"); page.wait_for_load_state("networkidle"); time.sleep(2.5)
shot(page, "G1-plan"); log("Plan: " + text(page)[:1800].replace("\n"," | "))
log("controls: " + str([(e.get_attribute("aria-label") or e.get_attribute("id") or e.inner_text()[:30]) for e in page.locator("main button, main input, main [role=combobox]").all()][:60]))
