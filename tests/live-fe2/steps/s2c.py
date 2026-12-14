log("Nút 'Thêm đồng tác giả' hiện với QTV khoa? " + str(page.get_by_role("button", name="Thêm đồng tác giả").count()))
page.get_by_role("button", name="Kiểm tra lại").first.click()
for i in range(40):
    time.sleep(3)
    t = text(page); j = t.find("AI kiểm tra trùng")
    seg = t[j:j+1500]
    if "Chưa kiểm tra" not in seg and "Đang" not in seg: break
shot(page, "s2-ai-result"); log(f"Sau {3*(i+1)}s: " + seg.replace("\n", " | ")[:1500])
log("Lỗi console/5xx: " + str(page.errors[-8:]))
