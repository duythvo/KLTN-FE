page.get_by_role("button", name="Làm mới").first.click(); time.sleep(2)
log("sau Làm mới: " + text(page)[300:600].replace("\n"," | "))
page.reload(); page.wait_for_load_state("networkidle"); time.sleep(2)
log("sau reload: " + text(page)[300:700].replace("\n"," | ")); shot(page, "I1-list")
