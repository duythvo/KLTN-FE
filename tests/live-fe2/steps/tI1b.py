import re
for b in page.get_by_role("button", name=re.compile("^Bỏ ")).all()[::-1]: b.click(); time.sleep(0.15)
for n in ["PGS.TS. Lê Minh Quang", "TS. Lý Quốc Bảo", "TS. Phạm Thanh Tùng", "TS. Đặng Thị Mai", "PGS.TS. Nguyễn Hữu Thắng"]:
    page.get_by_text(n, exact=True).first.click(); time.sleep(0.3)
log("Đã chọn: " + str(page.get_by_role("button", name=re.compile("^Bỏ ")).all_inner_texts()) + " " + str([b.get_attribute("aria-label") for b in page.get_by_role("button", name=re.compile("^Bỏ ")).all()]))
page.get_by_role("button", name="Chia hội đồng").click(); time.sleep(3)
shot(page, "I1-step2"); log("Bước 2: " + page.locator("section[aria-label='Hội đồng 1']").inner_text()[:900].replace("\n"," | "))
