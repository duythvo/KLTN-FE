import traceback
try:
    panel = page.get_by_label("Công cụ kiểm thử")
    panel.scroll_into_view_if_needed(); time.sleep(1); shot(page, "s8-jump-panel")
    log("Panel: " + panel.inner_text().replace("\n"," | "))
    panel.get_by_role("button").filter(has_text="Trường chấm").click(); time.sleep(4)
    page.wait_for_load_state("networkidle"); page.evaluate("window.scrollTo(0,0)"); time.sleep(1); shot(page, "s8-after-jump")
    t = text(page); i = t.find("Giai đoạn"); log("Sau nhảy: " + t[i:i+600].replace("\n"," | "))
except Exception: print(traceback.format_exc()[-1500:])
log("Lỗi: " + str(page.errors[-5:]))
