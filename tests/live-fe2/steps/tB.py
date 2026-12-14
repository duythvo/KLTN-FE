import re
import os
D = os.path.abspath("data")
def open_new():
    page.goto(BASE + "/innovation-rounds/scoring-rules"); page.wait_for_load_state("networkidle"); time.sleep(1)
    page.get_by_role("button", name="Thêm quyết định").click(); time.sleep(0.8)
    return page.get_by_role("dialog")
def fill(d, number):
    d.locator("#rule-title").fill("Quy định tiêu chí đánh giá sáng kiến năm học 2026-2027")
    d.locator("#rule-number").fill(number)
    d.locator("#rule-date").fill("2026-12-01")
    d.locator("#rule-file").set_input_files(os.path.join(D, "QD-215-QD-DHCN.pdf"))
    ed = d.locator("[contenteditable=true]").first
    ed.click(); ed.type("Điều 4. Sáng kiến được công nhận phải có tính mới, khả năng áp dụng và mang lại hiệu quả. Hồ sơ gồm Mẫu 1 (Đơn đề nghị) và Mẫu 2 (Báo cáo mô tả).")
def excel(d, f):
    d.locator('input[type=file][accept=".xlsx,.xls"]').set_input_files(os.path.join(D, f)); time.sleep(1.5)
def save(d):
    d.get_by_role("button", name="Lưu").click(); time.sleep(3)
login(page, "qlkh.test")
d = open_new(); fill(d, "215/QĐ-ĐHCN")
# B3a: không có tiêu chí
for b in d.get_by_role("button", name=re.compile("Xóa tiêu chí")).all()[::-1]: b.click()
save(d); log("B3a (không tiêu chí): " + (page.get_by_role("alert").all_inner_texts().__str__() + " | toast: " + str(page.locator("[data-sonner-toast]").all_inner_texts()))[:300]); shot(page, "B3a-no-criteria")
excel(d, "thang-diem-sai-tong.xlsx")
log("B3b nhập Excel tổng 90: " + str(page.locator("[data-sonner-toast]").all_inner_texts())[:300]); save(d)
log("B3b lưu: " + str(page.get_by_role("alert").all_inner_texts())[:300] + " | toast: " + str(page.locator("[data-sonner-toast]").all_inner_texts())[:300]); shot(page, "B3b-wrong-total")
excel(d, "thang-diem-215.xlsx"); d.locator("#rules-threshold").fill("70")
save(d); log("B1 lưu: dialog còn mở=" + str(page.get_by_role("dialog").count()) + " | toast: " + str(page.locator("[data-sonner-toast]").all_inner_texts())[:300])
time.sleep(1); shot(page, "B1-created"); log("Danh sách: " + text(page)[:600].replace("\n", " | "))
d = open_new(); fill(d, "215/QĐ-ĐHCN"); excel(d, "thang-diem-215.xlsx"); save(d)
log("B2 trùng số: " + str(page.get_by_role("alert").all_inner_texts())[:300] + " | toast: " + str(page.locator("[data-sonner-toast]").all_inner_texts())[:300]); shot(page, "B2-duplicate")
page.keyboard.press("Escape")
log("errors: " + str(page.errors[-5:]))
