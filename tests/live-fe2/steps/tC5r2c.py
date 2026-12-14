import re
exec(open("steps/wiz.py", encoding="utf-8").read())
page.keyboard.press("Escape")
phase(2, ptype="Chấm điểm", level="Cấp Trường", name="Chấm điểm sáng kiến cấp Trường", start="2027-01-06", end="2027-01-15")
page.get_by_role("button", name="Thêm giai đoạn").click(); time.sleep(0.5)
phase(3, ptype="Công bố", start="2027-01-16", end="2027-01-25"); page.locator("#phase-name").fill("Công bố kết quả")
log("lỗi: '" + step3_error() + "'"); next_btn().click(); time.sleep(1.5)
for n in ["Mẫu 01 - Đơn đề nghị công nhận sáng kiến", "Mẫu 02 - Báo cáo mô tả sáng kiến"]:
    page.get_by_label(f"Chọn mẫu {n}").check(); time.sleep(0.3)
next_btn().click(); time.sleep(1.5)
page.get_by_role("button", name="Tạo đợt").last.click(); time.sleep(4)
log("tạo: " + str(page.locator("[data-sonner-toast]").all_inner_texts()))
page.goto(BASE + "/innovation-rounds?tab=list"); page.wait_for_load_state("networkidle"); time.sleep(1.5)
row = page.locator("tr", has_text="Đợt 2 - Năm học 2026-2027").first
row.get_by_role("button", name="Kích hoạt").click(); time.sleep(1)
d = page.locator("[role=alertdialog],[role=dialog]")
if d.count(): d.first.get_by_role("button", name="Kích hoạt").last.click()
time.sleep(3); log("C10 đợt 2: " + page.locator("tr", has_text="Đợt 2 - Năm học 2026-2027").first.inner_text().replace("\n"," | ")[:250])
log("danh sách: " + page.locator("main table").first.inner_text()[:500].replace("\n"," | ")); shot(page, "C-round2")
