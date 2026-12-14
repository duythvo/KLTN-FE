login(page, "gv1.cntt.test")
page.goto(BASE + "/innovations/create"); page.wait_for_load_state("networkidle"); time.sleep(2.5)
shot(page, "E1-step0"); log("Bước 0: " + text(page)[:1200].replace("\n"," | "))
log("inputs: " + str([ (i.get_attribute("id"), i.get_attribute("type"), i.get_attribute("aria-label")) for i in page.locator("main input, main textarea, main button[role=combobox], main [role=radio]").all()][:30]))
