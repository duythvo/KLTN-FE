"""Read-only Playwright + API checks for the evaluation bug fixes.
Run (servers already up): python -I tests/bugfix-check.py
Does not create or modify data."""
import json, sys, urllib.request
sys.stdout.reconfigure(encoding="utf-8")
from playwright.sync_api import sync_playwright

FE, BE = "http://localhost:5173", "http://localhost:8080"
SHOTS = sys.argv[1] if len(sys.argv) > 1 else "."
results = []

def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""), flush=True)

def api(path, token=None, body=None):
    req = urllib.request.Request(BE + path, data=json.dumps(body).encode() if body else None,
                                 headers={"Content-Type": "application/json", **({"Authorization": f"Bearer {token}"} if token else {})})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read())

# ── Backend ──
tok = api("/auth/token", body={"personalId": "superadmin", "password": "password123"})["result"]["token"]
check("BE login superadmin", tok)
periods = api("/api/ees/v1/periods", tok)["result"]
open_periods = [p for p in periods if p["status"] == "OPEN"]
check("BE list periods", isinstance(periods, list), f"{len(periods)} periods, {len(open_periods)} OPEN, "
      f"statuses={sorted({p['status'] for p in periods})}")
for pid, pw in [("bithu_chibo", "Password123!"), ("gv_normal", "Password123!")]:
    r = api("/auth/token", body={"personalId": pid, "password": pw})["result"]
    roles = [x["name"] for x in (r.get("user") or {}).get("roles", [])]
    check(f"#10 account {pid} logs in", r.get("token"), f"roles={roles}")

def login(page, pid, pw):
    page.fill("#personalId", pid); page.fill("#password", pw); page.click("#login-submit")

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)

    # #13 deep link survives login
    ctx = browser.new_context(); page = ctx.new_page()
    page.goto(FE + "/evaluation/unit-voting"); page.wait_for_url("**/login")
    login(page, "gv_normal", "Password123!")
    page.wait_for_url("**/evaluation/unit-voting", timeout=15000)
    check("#13 QR link → login → vote page", "/evaluation/unit-voting" in page.url, page.url)

    # #2 sidebar role label
    page.wait_for_load_state("networkidle")
    side = page.locator("aside").first.inner_text()
    check("#2 gv_normal sidebar shows Giảng viên", "Giảng viên" in side and "Quản trị viên Khoa" not in side)
    ctx.close()

    for pid, pw, want in [("bithu_chibo", "Password123!", "Bí thư Chi bộ"),
                          ("superadmin", "password123", "Quản trị viên Hệ thống")]:
        ctx = browser.new_context(); page = ctx.new_page()
        page.goto(FE + "/login"); login(page, pid, pw); page.wait_for_url("**/dashboard**", timeout=15000)
        page.wait_for_load_state("networkidle")
        check(f"#2 {pid} sidebar shows {want}", want in page.locator("aside").first.inner_text())
        if pid != "superadmin":
            ctx.close(); continue

        # #1 / #9 workflow page
        page.goto(FE + "/evaluation/workflow"); page.wait_for_load_state("networkidle")
        page.screenshot(path=f"{SHOTS}/workflow.png", full_page=True)
        has_running = page.get_by_text("Đang diễn ra", exact=True).count() > 0
        check("#1 'Đang diễn ra' only with an OPEN period", has_running == bool(open_periods),
              f"badge={has_running}, open={len(open_periods)}")
        done = page.get_by_text("Đã qua", exact=True).count()
        green = page.locator("button.bg-emerald-50").count()
        check("#9 completed stages highlighted", done == 0 or green > 0, f"completed={done}, green={green}")

        # #3 periods page has draft tab
        page.goto(FE + "/admin/evaluation-periods"); page.wait_for_load_state("networkidle")
        page.screenshot(path=f"{SHOTS}/periods.png", full_page=True)
        check("#3 'Bản nháp' tab on periods page", page.get_by_role("tab", name="Bản nháp").count() > 0)

        # #12 review list without draft filter
        page.goto(FE + "/unit/staff-evaluations"); page.wait_for_load_state("networkidle")
        page.screenshot(path=f"{SHOTS}/staff-evals.png", full_page=True)
        check("#12 no 'Bản nháp' filter in review list", page.get_by_text("Bản nháp").count() == 0, page.url)
        ctx.close()
    browser.close()

fails = [r for r in results if not r[1]]
print(f"\n{len(results) - len(fails)}/{len(results)} passed")
sys.exit(1 if fails else 0)
