"""Lecturer submits an innovation through the real wizard (creates data on the dev DB, name starts with [TEST]).
Run (FE + BE up, a round accepting submissions):
  python -I tests/e2e-innovation-submit.py <screenshot_dir> [personalId password roundNamePart innovationName]"""
import sys
from playwright.sync_api import sync_playwright
sys.stdout.reconfigure(encoding="utf-8")
out = sys.argv[1] if len(sys.argv) > 1 else "."
USER, PASSWORD = (sys.argv[2], sys.argv[3]) if len(sys.argv) > 3 else ("giangvien", "password123")
ROUND = sys.argv[4] if len(sys.argv) > 4 else ""
NAME = sys.argv[5] if len(sys.argv) > 5 else "[TEST] Sáng kiến kiểm thử tự động"
api_log = []

def fill_step(page, step):
    w = page.locator("[data-innovation-wizard]")
    filled = 0
    for el in w.locator("input[type=text]:visible, input:not([type]):visible, textarea:visible").all():
        try:
            if not el.input_value() and el.is_editable():
                el.fill(f"[TEST] nội dung {step}.{filled + 1}"); filled += 1
        except Exception:
            pass
    for el in w.locator("input[type=number]:visible").all():
        if not el.input_value(): el.fill("100"); filled += 1
    for el in w.locator("input[type=date]:visible").all():
        if not el.input_value(): el.fill("2026-11-19"); filled += 1
    return filled

with sync_playwright() as p:
    b = p.chromium.launch(headless=True); page = b.new_page(viewport={"width": 1440, "height": 1000})
    page.on("response", lambda r: api_log.append(f"{r.status} {r.request.method} {r.url.split('8080')[1][:90]}")
            if ":8080" in r.url and (r.status >= 400 or r.request.method != "GET") else None)
    page.on("pageerror", lambda e: print("PAGEERROR", str(e)[:200]))
    page.goto("http://localhost:5173/login"); page.fill("#personalId", USER); page.fill("#password", PASSWORD)
    page.click("#login-submit"); page.wait_for_url("**/dashboard**", timeout=60000)
    page.goto("http://localhost:5173/innovations/create"); page.wait_for_load_state("networkidle")
    if page.locator("#wizard-round").count():  # several rounds accept submissions: pick ours
        page.locator("#wizard-round").click()
        page.get_by_role("option").filter(has_text=ROUND).first.click()
        page.wait_for_load_state("networkidle")
    page.get_by_placeholder("Nhập tên sáng kiến").fill(NAME)
    page.get_by_label("Có chấm điểm").check()
    page.get_by_role("button", name="Tiếp").click(); page.wait_for_timeout(2500)

    for step in (2, 3):
        n = fill_step(page, step)
        buttons = [x.inner_text().strip() for x in page.locator("[data-innovation-wizard] ~ * button, button:visible").all() if x.inner_text().strip()]
        print(f"step {step}: filled {n}; buttons: {buttons[-6:]}")
        page.screenshot(path=f"{out}/wiz-{step}-filled.png", full_page=True)
        nxt = page.get_by_role("button", name="Tiếp")
        if step == 2 and nxt.count():
            nxt.last.click(); page.wait_for_timeout(3000)
        elif step == 3:
            submit = page.get_by_role("button", name="Nộp", exact=False)
            print("submit buttons:", [x.inner_text() for x in submit.all()])
            if submit.count():
                submit.last.click(); page.wait_for_timeout(1000)
                confirm = page.get_by_role("alertdialog").or_(page.get_by_role("dialog"))
                if confirm.count():
                    confirm.get_by_role("button").filter(has_text="Nộp").last.click()
                page.wait_for_timeout(4000)
        errs = page.locator("[role=alert], .text-red-600, .text-destructive, [data-sonner-toast]").all_inner_texts()
        if errs: print(f"  messages after step {step}:", [e[:120] for e in errs][:6])
    page.screenshot(path=f"{out}/wiz-done.png", full_page=True)
    print("final url:", page.url)
    b.close()
print("API calls:"); [print("  ", x) for x in api_log]
