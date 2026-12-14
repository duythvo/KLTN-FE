def row_text():
    return page.locator("tr", has_text="gv4.ddt.test").first.inner_text()[:150].replace("\n", " | ")
def toggle(label):
    page.goto(BASE + "/users"); page.wait_for_load_state("networkidle"); time.sleep(1)
    s = page.get_by_placeholder("Tìm").first
    s.fill("gv4.ddt.test"); s.press("Enter"); time.sleep(2)
    row = page.locator("tr", has_text="gv4.ddt.test").first
    row.locator(f'button[title="{label}"], button[aria-label="{label}"]').first.click(); time.sleep(0.5)
    d = page.get_by_role("dialog")
    d.get_by_role("button", name=label, exact=True).last.click(); time.sleep(2)
    log("  sau " + label + ": " + row_text())
login(page, "admin"); toggle("Khóa tài khoản"); shot(page, "A4-locked")
page.goto(BASE + "/login"); page.evaluate("() => { localStorage.clear(); sessionStorage.clear(); }")
page.goto(BASE + "/login"); page.wait_for_selector("#personalId")
page.fill("#personalId", "gv4.ddt.test"); page.fill("#password", PW); page.click("#login-submit"); time.sleep(3)
log("A4 đăng nhập khi bị khoá → " + page.url + " | " + text(page)[:160].replace("\n", " | ")); shot(page, "A4-login-locked")
login(page, "admin"); toggle("Mở khóa tài khoản")
login(page, "gv4.ddt.test"); log("A4 sau mở khoá: " + page.url)
