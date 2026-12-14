page.mouse.click(700, 760); time.sleep(0.5)
def role(name, label):
    b = page.get_by_role("button", name=f"Thao tác với {name}")
    b.focus(); page.keyboard.press("Enter"); time.sleep(0.8); log("  menu " + name + ": " + str(page.get_by_role("menuitem").all_inner_texts()))
    page.get_by_role("menuitem", name=label).click(); time.sleep(0.6)
role("PGS.TS. Trần Văn Hùng", "Đặt Chủ tịch")
role("ThS. Bùi Quốc Anh", "Đặt Ủy viên")
page.get_by_label("Tên hội đồng 1").fill("Hội đồng sáng kiến cấp Khoa CNTT – Đợt 1 năm học 2026-2027")
shot(page, "G1-plan-roles"); log("Thành viên: " + page.locator("section[aria-label='Hội đồng 1']").inner_text()[:420].replace("\n"," | "))
