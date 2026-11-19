"""Every sidebar link a persona sees must open: no redirect to /dashboard, no API 401/403/5xx.
Run (FE + BE up): python -I tests/e2e-sidebar-links.py [personaId ...]"""
import sys
from playwright.sync_api import sync_playwright
sys.stdout.reconfigure(encoding="utf-8")
FE = "http://localhost:5173"
PW = {"giangvien": "password123", "02001001": "password123", "qtv_khoa": "password123", "qtv_qlkh": "password123",
      "tv_hoidong": "password123", "superadmin": "password123"}
personas = sys.argv[1:] or ["giangvien", "bithu_chibo", "truongkhoa_cntt", "thuky_cntt", "tv_hoidong", "qtv_qlkh"]
fails = 0
with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    for pid in personas:
        ctx = browser.new_context(); page = ctx.new_page()
        bad = []
        page.on("response", lambda r: bad.append(f"{r.status} {r.url.split('8080')[1].split('?')[0]}")
                if ":8080" in r.url and (r.status in (401, 403) or r.status >= 500) else None)
        page.goto(FE + "/login"); page.fill("#personalId", pid); page.fill("#password", PW.get(pid, "Password123!"))
        page.click("#login-submit"); page.wait_for_url("**/dashboard**", timeout=60000); page.wait_for_load_state("networkidle")
        links = set()
        for module in ["Sáng kiến", "Đánh giá"]:
            tab = page.locator("aside").get_by_role("button", name=module)
            if tab.count():
                tab.first.click(); page.wait_for_timeout(300)
            # open collapsed groups so their child links render
            for btn in page.locator("aside button[aria-expanded='false']").all():
                try: btn.click(timeout=1000)
                except Exception: pass
            links |= {h for h in page.locator("aside a[href^='/']").evaluate_all("els => els.map(e => e.getAttribute('href'))")}
        problems = []
        for href in sorted(links):
            bad.clear()
            page.goto(FE + href)
            try: page.wait_for_load_state("networkidle", timeout=15000)
            except Exception: pass
            landed = page.url.replace(FE, "")
            if (landed.startswith("/dashboard") and not href.startswith("/dashboard")) or bad:
                problems.append(f"{href} -> {landed} {sorted(set(bad))}")
        fails += len(problems)
        print(f"{pid}: {len(links)} links, {len(problems)} broken")
        for x in problems: print("   ", x)
        ctx.close()
    browser.close()
sys.exit(1 if fails else 0)
