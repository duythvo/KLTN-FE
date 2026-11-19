"""Unit vote over QR, backed by the server: manager opens, a lecturer on another device votes once,
a logged-out scanner is sent to login and lands back on the vote, closing locks the page.
Creates one unit vote session in the open period. Run (FE + BE up): python -I tests/e2e-unit-vote-qr.py <screenshot_dir>"""
import sys
from playwright.sync_api import sync_playwright
sys.stdout.reconfigure(encoding="utf-8")
out = sys.argv[1] if len(sys.argv) > 1 else "."
FE = "http://localhost:5173"
results, errors = [], []

def check(name, ok, detail=""):
    results.append(bool(ok)); print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""), flush=True)

def login(page, pid, pw, wait="**/dashboard**"):
    page.goto(FE + "/login"); page.fill("#personalId", pid); page.fill("#password", pw); page.click("#login-submit")
    page.wait_for_url(wait, timeout=60000)

with sync_playwright() as p:
    b = p.chromium.launch(headless=True)
    mgr = b.new_context(viewport={"width": 1440, "height": 1000}).new_page()
    mgr.on("pageerror", lambda e: errors.append(str(e)[:200]))
    login(mgr, "superadmin", "password123")
    mgr.goto(FE + "/unit/voting-room"); mgr.wait_for_load_state("networkidle"); mgr.wait_for_timeout(2000)
    if mgr.get_by_role("button", name="Đóng bỏ phiếu").count():  # leftover from an earlier run
        mgr.get_by_role("button", name="Đóng bỏ phiếu").click(); mgr.wait_for_timeout(1500)
    mgr.get_by_role("button", name="Mở bỏ phiếu").click(); mgr.wait_for_timeout(2000)
    dialog = mgr.get_by_role("dialog")
    link = dialog.locator("input[readonly], a[href*='unit-voting']").first
    url = link.get_attribute("href") or link.input_value() if link.count() else ""
    if not url:
        url = mgr.evaluate("() => [...document.querySelectorAll('[role=dialog] *')].map(e => e.textContent).find(t => t && t.includes('/evaluation/unit-voting')) || ''")
    import re
    m = re.search(r"https?://\S*?/evaluation/unit-voting\?periodId=[0-9a-f-]{36}&deptId=[0-9a-f-]{36}", url or "")
    url = m.group(0) if m else url
    check("manager opened the vote and got a QR link", "/evaluation/unit-voting" in url and "periodId=" in url, url)
    mgr.keyboard.press("Escape")

    # logged-out scanner: login then straight back to the vote page
    gv = b.new_context(viewport={"width": 420, "height": 900}).new_page()
    gv.on("pageerror", lambda e: errors.append(str(e)[:200]))
    gv.goto(url); gv.wait_for_url("**/login**", timeout=30000)
    gv.fill("#personalId", "gv_normal"); gv.fill("#password", "Password123!"); gv.click("#login-submit")
    gv.wait_for_url("**/evaluation/unit-voting**", timeout=60000); gv.wait_for_load_state("networkidle"); gv.wait_for_timeout(1500)
    check("after login the scanner lands on the vote page", "/evaluation/unit-voting" in gv.url, gv.url)
    check("lecturer sees the ballot while the vote is open", gv.get_by_role("button", name="Gửi phiếu").count() == 1)
    gv.screenshot(path=f"{out}/unit-vote-gv.png", full_page=True)
    gv.get_by_role("button", name="Gửi phiếu").click(); gv.wait_for_timeout(2000)
    check("ballot accepted once", gv.get_by_text("Bạn đã bỏ phiếu").count() == 1)

    mgr.wait_for_timeout(5500)
    check("manager sees the participation count from the server", "1/" in mgr.locator("main").inner_text())
    mgr.get_by_role("button", name="Đóng bỏ phiếu").click(); mgr.wait_for_timeout(1500)
    gv.reload(); gv.wait_for_load_state("networkidle"); gv.wait_for_timeout(1500)
    check("after closing, the lecturer page is locked", gv.get_by_text("Bỏ phiếu đã đóng").count() == 1 and gv.get_by_role("button", name="Gửi phiếu").count() == 0)
    mgr.screenshot(path=f"{out}/unit-vote-mgr.png", full_page=True)
    b.close()
print(f"\n{sum(results)}/{len(results)} passed; page errors: {errors}")
