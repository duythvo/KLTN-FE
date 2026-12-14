import re
page.get_by_role("combobox").first.click(); time.sleep(0.4)
page.get_by_role("option").filter(has_text="Đợt 1 - Năm học 2026-2027").first.click(); time.sleep(2)
log("nút: " + str([b for b in page.locator("main button").all_inner_texts() if b.strip()][:12]))
b = page.get_by_role("button", name=re.compile("Mẫu 5"))
b.first.click(); time.sleep(4); shot(page, "J2-mau5"); log("Sau Mẫu 5: " + page.url + " | " + text(page)[:900].replace("\n"," | "))
