page.get_by_role("button", name="Đồng bộ kho đối chiếu").click(); time.sleep(3)
d = page.get_by_role("dialog")
log("sau bấm: " + (d.first.inner_text()[:300].replace("\n"," | ") if d.count() else text(page)[:600].replace("\n"," | ")))
for _ in range(20):
    time.sleep(5)
    t = text(page)
    if "Đang đồng bộ" not in t: break
shot(page, "F3-sync"); log("F3: " + text(page)[:700].replace("\n"," | "))
