"""Council members score every assigned innovation through the real ScoreDialog.
Innovation names containing " A" get the highest level of each criterion (passes), others the lowest (fails).
Run: python -I tests/e2e-council-scoring.py <personalId:password> [...]"""
import sys
from playwright.sync_api import sync_playwright
sys.stdout.reconfigure(encoding="utf-8")
fails = 0
with sync_playwright() as p:
    b = p.chromium.launch(headless=True)
    for cred in sys.argv[1:]:
        pid, pw = cred.split(":", 1)
        page = b.new_page(viewport={"width": 1440, "height": 1000})
        errors = []
        page.on("response", lambda r: errors.append(f"{r.status} {r.request.method} {r.url.split('8080')[1][:90]}")
                if ":8080" in r.url and r.status >= 400 else None)
        page.goto("http://localhost:5173/login"); page.fill("#personalId", pid); page.fill("#password", pw); page.click("#login-submit")
        page.wait_for_url("**/dashboard**", timeout=60000)
        page.goto("http://localhost:5173/council/scoring"); page.wait_for_load_state("networkidle"); page.wait_for_timeout(1200)
        rows = page.locator("tr").filter(has=page.get_by_role("button", name="Chấm điểm"))
        names = [r.locator("td").first.inner_text().strip() for r in rows.all()]
        for name in names:
            row = page.locator("tr").filter(has_text=name).first
            row.get_by_role("button", name="Chấm điểm").click()
            dlg = page.get_by_role("dialog"); dlg.locator("input[type=radio]").first.wait_for(timeout=30000)  # the score sheet loads async
            high = name.endswith(" A")
            groups = sorted(set(dlg.locator("input[type=radio]").evaluate_all("els => els.map(e => e.name)")))
            for g in groups:
                opts = dlg.locator(f"input[type=radio][name='{g}']")
                (opts.last if high else opts.first).check()
            for t in dlg.locator("textarea").all():
                t.fill("[TEST] nhận xét tự động")
            total = dlg.get_by_text("Tổng điểm").inner_text()
            with page.expect_response(lambda r: "/scores" in r.url and r.request.method in ("POST", "PUT")) as resp:
                dlg.get_by_role("button", name="Lưu phiếu").click()
            ok = resp.value.status < 400
            fails += not ok
            print(f"{pid} scored '{name}' {total.strip()} -> {resp.value.status}")
            page.wait_for_timeout(800)
            if page.get_by_role("dialog").count():
                page.get_by_role("dialog").get_by_role("button", name="Đóng").first.click()
        if errors: print("  API errors:", errors)
        page.close()
    b.close()
sys.exit(1 if fails else 0)
