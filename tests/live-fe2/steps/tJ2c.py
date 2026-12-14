import re
f = page.get_by_label(re.compile("^Đơn vị")).first
log("ô đơn vị: " + str(f.count()))
f.fill("Phòng Quản lý khoa học & Hợp tác quốc tế")
log("nút: " + str([b for b in page.locator("main button").all_inner_texts() if b.strip()][-6:]))
