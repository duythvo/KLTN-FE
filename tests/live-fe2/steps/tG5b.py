import re
page.get_by_role("tab", name=re.compile("Phiếu lệch")).click(); time.sleep(1.5)
shot(page, "G5-deviations"); log("Phiếu lệch: " + text(page)[-900:].replace("\n"," | "))
log("nút: " + str([b for b in page.locator("main button").all_inner_texts() if b.strip()][-10:]))
