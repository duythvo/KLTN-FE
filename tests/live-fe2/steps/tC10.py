page.goto(BASE + "/innovation-rounds?tab=list"); page.wait_for_load_state("networkidle"); time.sleep(1.5)
row = page.locator("tr", has_text="Đợt 1 - Năm học 2026-2027").first
row.get_by_role("button", name="Kích hoạt").click(); time.sleep(1)
d = page.get_by_role("alertdialog")
if not d.count(): d = page.get_by_role("dialog")
if d.count(): log("  hộp xác nhận: " + d.first.inner_text()[:200].replace("\n"," | ")); d.first.get_by_role("button", name="Kích hoạt").last.click()
time.sleep(3); log("C10: " + str(page.locator("[data-sonner-toast]").all_inner_texts()) + " | " + page.locator("tr", has_text="Đợt 1 - Năm học 2026-2027").first.inner_text().replace("\n"," | ")[:200])
page.goto(BASE + "/innovation-rounds"); page.wait_for_load_state("networkidle"); time.sleep(2)
shot(page, "C12-overview"); log("C12: " + text(page)[:900].replace("\n"," | "))
