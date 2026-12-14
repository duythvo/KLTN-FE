page.get_by_text("ThS. Bùi Quốc Anh", exact=True).first.click(); time.sleep(0.8)
log("Đã chọn: " + page.get_by_text("Đã chọn").locator("xpath=..").inner_text()[:100].replace("\n"," | "))
page.get_by_role("button", name="Chia hội đồng").click(); time.sleep(3)
shot(page, "G1-plan-step2"); log("Bước 2: " + text(page)[:2500].replace("\n"," | "))
