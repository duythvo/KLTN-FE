import os
d = page.get_by_role("dialog")
d.locator("#rd-number").fill("1268/QĐ-ĐHCN"); d.locator("#rd-date").fill("2026-12-10")
d.locator("#rd-file").set_input_files(os.path.abspath("data/QD-CN-0123-QD-DHCN.pdf")); time.sleep(0.5)
d.get_by_role("button", name="Công bố").click(); time.sleep(4)
log("J3: " + str(page.locator("[data-sonner-toast]").all_inner_texts()) + " | " + text(page)[:900].replace("\n"," | ")); shot(page, "J3-published")
