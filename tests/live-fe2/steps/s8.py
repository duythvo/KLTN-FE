import traceback
try:
    login(page, "admin")
    page.goto(BASE + "/innovation-rounds"); page.wait_for_load_state("networkidle"); time.sleep(2.5)
    shot(page, "s8-rounds")
    row = page.locator("tr", has_text="[Test AI case 9]").locator("visible=true").first
    log("Dòng đợt: " + row.inner_text().replace("\n"," | ")[:300])
    log("Nút trong dòng: " + str([(b.inner_text(), b.get_attribute("aria-label"), b.get_attribute("title")) for b in row.get_by_role("button").all()]))
except Exception: print(traceback.format_exc()[-1500:])
