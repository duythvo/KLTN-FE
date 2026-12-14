page.keyboard.press("Escape"); time.sleep(0.5)
page.get_by_role("button", name="Nộp hồ sơ").click(); time.sleep(6)
log("E3: " + page.url + " | toast " + str(page.locator("[data-sonner-toast]").all_inner_texts()))
shot(page, "E3-submitted"); log(text(page)[:900].replace("\n"," | "))
