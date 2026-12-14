import re
page.reload(); page.wait_for_load_state("networkidle"); time.sleep(1.5)
page.get_by_role("button", name=re.compile("Vẫn xoá")).click(); time.sleep(1)
d = page.locator("[role=alertdialog], [role=dialog]").first
log("hộp: " + d.inner_text()[:250].replace("\n"," | ")); shot(page, "F3-confirm")
btns = d.get_by_role("button").all_inner_texts(); log("nút: " + str(btns))
d.get_by_role("button", name=re.compile("Xác nhận|Đồng ý|Xoá|Xóa|Tiếp tục")).last.click()
for _ in range(20):
    time.sleep(4)
    if "Đang đồng bộ" not in text(page): break
shot(page, "F3-sync-force"); log("F3: " + text(page)[150:600].replace("\n"," | "))
