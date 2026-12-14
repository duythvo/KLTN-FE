shot(page, "peek"); log(page.url + " | toast " + str(page.locator("[data-sonner-toast]").all_inner_texts()) + " | alerts " + str(page.get_by_role("alert").all_inner_texts()[:3]))
