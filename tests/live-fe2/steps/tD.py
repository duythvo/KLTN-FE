import re
login(page, "qtk.ddt.test")
page.goto(BASE + "/faculty/councils"); page.wait_for_load_state("networkidle"); time.sleep(1.5)
t = page.get_by_text("Lịch khoa", exact=True)
if t.count(): t.first.click(); time.sleep(1.5)
shot(page, "D-faculty-schedule"); log("Trang: " + text(page)[:600].replace("\n"," | "))
def set_sched(v, label):
    page.get_by_role("button", name=re.compile("Thao tác lịch")).first.click(); time.sleep(0.4)
    page.get_by_role("menuitem", name=label).click(); time.sleep(0.6)
    d = page.get_by_role("dialog")
    for k, x in v.items():
        if d.locator(f"#ds-{k}").is_enabled(): d.locator(f"#ds-{k}").fill(x)
    d.get_by_role("button").filter(has_text=re.compile("Lưu|Gia hạn")).last.click(); time.sleep(2.5)
    r = str(page.locator("[data-sonner-toast]").all_inner_texts()) + " | alert: " + str(d.get_by_role("alert").all_inner_texts() if d.count() else [])
    if page.get_by_role("dialog").count(): page.keyboard.press("Escape"); time.sleep(0.4)
    return r
log("D2 ngoài khung: " + set_sched({"submissionStart": "2026-12-14", "submissionEnd": "2026-12-22", "scoringStart": "2026-12-23", "scoringEnd": "2027-01-02"}, "Đặt lịch")); shot(page, "D2-outside")
time.sleep(4)
log("D1 trong khung: " + set_sched({"submissionStart": "2026-12-14", "submissionEnd": "2026-12-22", "scoringStart": "2026-12-23", "scoringEnd": "2026-12-27"}, "Đặt lịch"))
time.sleep(1); shot(page, "D1-set"); log("Bảng: " + page.locator("table").last.inner_text()[:300].replace("\n"," | "))
