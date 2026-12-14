import traceback
try:
    page.locator("tr", has_text="Bảng điều khiển thống kê").locator("visible=true").first.get_by_role("button", name="Xác nhận kết quả").click(); time.sleep(1.5)
    d = page.get_by_role("dialog") if page.get_by_role("dialog").count() else page.get_by_role("alertdialog")
    log("Dialog: " + d.inner_text()[:800].replace("\n"," | ")); shot(page, "s7-track-dialog")
    log("controls: " + str([(b.inner_text(), b.get_attribute("role")) for b in d.locator("button, [role=radio], input").all()][:12]))
except Exception: print(traceback.format_exc()[-1500:])
