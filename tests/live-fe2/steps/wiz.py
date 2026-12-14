# hàm dùng chung cho wizard tạo đợt
def pick(trigger, option):
    page.locator(trigger).click(); time.sleep(0.3)
    page.get_by_role("option", name=option, exact=True).click(); time.sleep(0.3)
def phase(i, name=None, ptype=None, level=None, start=None, end=None):
    page.locator("section[aria-labelledby=phase-list-heading]").locator("ol > li").nth(i).locator("button").first.click(); time.sleep(0.3)
    if ptype: pick("#phase-type", ptype)
    if level: pick("#phase-council", level)
    if name: page.locator("#phase-name").fill(name)
    if start: page.locator("#phase-start").fill(start)
    if end: page.locator("#phase-end").fill(end)
def step3_error():
    s = page.locator("span.text-amber-600")
    return s.first.inner_text() if s.count() else ""
def next_btn():
    return page.get_by_role("button", name="Tiếp theo").last
def start_wizard():
    page.goto(BASE + "/innovation-rounds"); page.wait_for_load_state("networkidle"); time.sleep(1)
    page.get_by_role("button", name="Tạo đợt mới").first.click(); time.sleep(1.5)
    # bản nháp cũ trong localStorage → bắt đầu lại
    b = page.get_by_role("button", name=re.compile("Xoá nháp|Xóa nháp|Bắt đầu lại|Tạo mới"))
    if b.count() and b.first.is_visible(): log("  có nháp cũ: " + b.first.inner_text())
