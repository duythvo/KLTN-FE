import re
login(page, "qlkh.test")
page.goto(BASE + "/university/councils"); page.wait_for_load_state("networkidle"); time.sleep(2)
log("Trang HĐ Trường: " + text(page)[:500].replace("\n"," | "))
b = page.get_by_role("button", name=re.compile("Thành lập"))
log("nút: " + str(b.all_inner_texts())); b.first.click(); time.sleep(2.5)
page.get_by_label("Đợt").first.click(); time.sleep(0.5); page.get_by_role("option").filter(has_text="Đợt 1 - Năm học 2026-2027").first.click(); time.sleep(2.5)
shot(page, "I1-plan"); log("Plan: " + text(page)[:1500].replace("\n"," | "))
