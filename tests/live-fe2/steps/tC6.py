page.get_by_role("button", name="Tạo đợt").last.click(); time.sleep(4)
log("Sau tạo: " + page.url + " | toast: " + str(page.locator("[data-sonner-toast]").all_inner_texts()))
log(text(page)[:700].replace("\n"," | ")); shot(page, "C-created")
