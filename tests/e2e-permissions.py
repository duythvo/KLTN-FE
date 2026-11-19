"""Permission matrix: every persona x every route. Read-only (only GET pages; no clicks).
Run (FE 5173 + BE 8080 up): python -I tests/e2e-permissions.py [out.json]
Reports per route: blocked (redirected to /dashboard), API 403s (FE lets in, BE refuses), API 5xx, page errors."""
import json, sys
from playwright.sync_api import sync_playwright
sys.stdout.reconfigure(encoding="utf-8")

FE = "http://localhost:5173"
PERSONAS = [
    ("giangvien", "password123"), ("02001001", "password123"), ("bithu_chibo", "Password123!"),
    ("truongkhoa_cntt", "Password123!"), ("thuky_cntt", "Password123!"), ("qtv_khoa", "password123"),
    ("qtv_qlkh", "password123"), ("tv_hoidong", "password123"), ("hoidong_truong", "Password123!"),
    ("superadmin", "password123"),
]
ROUTES = [
    "/dashboard", "/profile", "/innovations", "/innovations/create", "/council/scoring", "/council/evaluations",
    "/faculty/innovations", "/faculty/councils", "/admin/innovations", "/university/councils",
    "/admin/evaluation-periods", "/admin/monthly-ratings", "/admin/audit-logs", "/evaluation/workflow",
    "/evaluation/my-eligibility", "/evaluation/my-dossier", "/evaluation/cv-supplement", "/evaluation/unit-voting",
    "/unit/voting-room", "/unit/proxy-evaluation", "/party/evaluation-reviews", "/unit/staff-evaluations",
    "/unit/quality-evaluation", "/unit/emulation-proposal", "/council/appraisal-dashboard",
    "/council/decision-issuance", "/council/voting-room", "/council/advanced-awards", "/councils",
    "/councils/create", "/innovation-rounds", "/innovation-rounds/scoring-rules", "/templates-v3",
    "/users", "/departments", "/system-backup",
]

out = sys.argv[1] if len(sys.argv) > 1 else "perm.json"
result = {}
with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    for pid, pw in PERSONAS:
        ctx = browser.new_context(); page = ctx.new_page()
        current = {"api": [], "err": []}
        page.on("response", lambda r: current["api"].append((r.status, r.request.method, r.url.split("8080")[1].split("?")[0]))
                if ":8080" in r.url and r.status in (401, 403) or (":8080" in r.url and r.status >= 500) else None)
        page.on("pageerror", lambda e: current["err"].append(str(e)[:160]))
        page.goto(FE + "/login"); page.fill("#personalId", pid); page.fill("#password", pw); page.click("#login-submit")
        page.wait_for_url("**/dashboard**", timeout=60000)
        roles = page.evaluate("() => localStorage.length")  # keep session warm
        result[pid] = {}
        for route in ROUTES:
            current["api"].clear(); current["err"].clear()
            page.goto(FE + route)
            try:
                page.wait_for_load_state("networkidle", timeout=15000)
            except Exception:
                pass
            page.wait_for_timeout(400)
            landed = page.url.replace(FE, "").split("?")[0]
            blocked = landed.startswith("/dashboard") and not route.startswith("/dashboard")
            result[pid][route] = {"blocked": blocked, "landed": landed,
                                  "api": sorted(set(f"{s} {m} {u}" for s, m, u in current["api"])),
                                  "err": sorted(set(current["err"]))}
        ctx.close()
        print(pid, "done", flush=True)
    browser.close()
json.dump(result, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("saved", out)
