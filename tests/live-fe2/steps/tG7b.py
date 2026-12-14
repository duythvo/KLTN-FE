d = page.locator("[role=alertdialog], [role=dialog]").first
if not d.count():
    page.get_by_role("button", name="Đóng hội đồng").first.click(); time.sleep(1); d = page.locator("[role=alertdialog], [role=dialog]").first
d.get_by_role("button", name="Đóng", exact=True).first.click(); time.sleep(4)
log("sau: " + str(page.locator("[data-sonner-toast]").all_inner_texts()) + " | " + text(page)[:300].replace("\n"," | ")); shot(page, "G7-closed")
