"""Playwright + API checks that WRITE data (Neon dev DB).
Run (servers up): python -I tests/bugfix-write-check.py [screenshot_dir]
Creates a period "[TEST] ..." for year 2098-2099, opens it, submits gv_normal's dossier,
then archives the period. Closes any other OPEN period first (no auto-seeded period anymore)."""
import io, json, re, sys, time, urllib.request, zipfile
from playwright.sync_api import sync_playwright
sys.stdout.reconfigure(encoding="utf-8")

FE, BE = "http://localhost:5173", "http://localhost:8080"
SHOTS = sys.argv[1] if len(sys.argv) > 1 else "."
YEAR = "2098-2099"
results = []

def check(name, ok, detail=""):
    results.append((name, bool(ok)))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""), flush=True)

def api(path, token=None, body=None, method=None):
    req = urllib.request.Request(BE + path, method=method,
                                 data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Content-Type": "application/json", **({"Authorization": f"Bearer {token}"} if token else {})})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read())

def login(page, pid, pw):
    page.goto(FE + "/login"); page.fill("#personalId", pid); page.fill("#password", pw); page.click("#login-submit")
    page.wait_for_url("**/dashboard**", timeout=15000)

tok = api("/auth/token", body={"personalId": "superadmin", "password": "password123"})["result"]["token"]
periods = api("/api/ees/v1/periods", tok)["result"]
for p in periods:
    if p["status"] == "OPEN" and p["academicYear"] != YEAR:
        api(f"/api/ees/v1/periods/{p['id']}/status?status=CLOSED", tok, method="PATCH")
        print(f"info: closed OPEN period {p['academicYear']} ({p['name']})")

# #3 BE: new period is DRAFT
test = next((p for p in periods if p["academicYear"] == YEAR), None)
if not test:
    day = 86400_000; now = int(time.time() * 1000)
    test = api("/api/ees/v1/periods", tok, body={
        "academicYear": YEAR, "name": "[TEST] Đợt kiểm thử tự động",
        "startDate": now - day, "personalDeadline": now + 30 * day,
        "unitDeadline": now + 40 * day, "endDate": now + 60 * day})["result"]
    check("#3 BE: new period created as DRAFT", test["status"] == "DRAFT", test["status"])
else:
    api(f"/api/ees/v1/periods/{test['id']}/status?status=DRAFT", tok, method="PATCH")
    print("info: reused existing test period, reset to DRAFT")

# fresh dossier for gv_normal in the test period (dev endpoint) so submit can run again
gv_tok = api("/auth/token", body={"personalId": "gv_normal", "password": "Password123!"})["result"]["token"]
try:
    api(f"/api/ees/v1/dev/reset-my-evaluation?personalId=gv_normal&periodId={test['id']}", gv_tok, body={}, method="POST")
    print("info: gv_normal dossier reset")
except Exception as e:
    print("info: reset skipped:", e)

with sync_playwright() as pw:
    browser = pw.chromium.launch(headless=True)

    # #1 no open period → no "Đang diễn ra"
    ctx = browser.new_context(); page = ctx.new_page()
    login(page, "superadmin", "password123")
    page.goto(FE + "/evaluation/workflow"); page.wait_for_load_state("networkidle")
    check("#1 no OPEN period → no 'Đang diễn ra'", page.get_by_text("Đang diễn ra", exact=True).count() == 0)
    check("#1 shows 'Chưa có đợt đánh giá đang mở'", page.get_by_text("Chưa có đợt đánh giá đang mở").count() > 0)

    # #3 UI: open the draft with "Mở đợt"
    page.goto(FE + "/admin/evaluation-periods"); page.wait_for_load_state("networkidle")
    card = page.locator("div", has_text=f"Năm học {YEAR}").filter(has=page.get_by_role("button", name="Mở đợt")).last
    check("#3 UI: draft shows 'Bản nháp' + 'Mở đợt'", card.get_by_text("Bản nháp").count() > 0)
    page.screenshot(path=f"{SHOTS}/periods-draft.png", full_page=True)
    card.get_by_role("button", name="Mở đợt").click()
    page.get_by_role("alertdialog").or_(page.get_by_role("dialog")).get_by_role("button", name="Mở đợt").click()
    page.wait_for_timeout(1500)
    status = next(p for p in api("/api/ees/v1/periods", tok)["result"] if p["id"] == test["id"])["status"]
    check("#3 UI 'Mở đợt' → period OPEN", status == "OPEN", status)
    ctx.close()

    # gv_normal: #4 past-year needs decision number, #5 Word export, #6 scroll after submit
    ctx = browser.new_context(accept_downloads=True); page = ctx.new_page()
    login(page, "gv_normal", "Password123!")
    page.goto(FE + "/evaluation/my-dossier"); page.wait_for_load_state("networkidle")

    page.get_by_role("tab", name="Lịch sử các năm").click()
    page.get_by_role("button", name="Thêm năm học").first.click()
    page.get_by_placeholder("Ví dụ: 2021 - 2022").fill("2020 - 2021")
    page.get_by_role("button", name="Lưu", exact=True).click()
    try:
        page.get_by_text("Vui lòng nhập số quyết định").first.wait_for(timeout=5000); rejected = True
    except Exception:
        rejected = False
    check("#4 past year without decision number is rejected", rejected)
    page.get_by_placeholder("QĐ số .../QĐ-ĐHCN ngày ...").fill("QĐ số 1/QĐ-TEST")
    page.get_by_role("button", name="Lưu", exact=True).click()
    page.wait_for_timeout(500)
    key = page.evaluate("Object.keys(localStorage).filter(k => k.startsWith('evaluation_history_records'))")
    check("#4 history stored per account", any(k != "evaluation_history_records" for k in key), str(key))

    page.get_by_role("tab", name=re.compile("Kê khai|hiện tại", re.I)).first.click()
    page.get_by_role("button", name="Mẫu Giảng viên").click()

    with page.expect_download() as dl:
        page.get_by_role("button", name=re.compile(r"Xuất Mẫu 0[12]")).last.click()
    data = open(dl.value.path(), "rb").read()
    xml = zipfile.ZipFile(io.BytesIO(data)).read("word/document.xml").decode("utf-8")
    i = xml.index("Họ và tên: </w:t>"); para = xml[xml.rfind("<w:p>", 0, i):xml.index("</w:p>", i)]
    name = re.sub(r"<[^>]+>", "", para).replace("Họ và tên: ", "")
    check("#5 Word: 'Họ và tên' line not bold", "<w:b/>" not in para)
    check("#5 Word: name not forced to UPPERCASE", name != name.upper(), name)

    page.get_by_role("button", name="Ký và nộp").click()
    page.get_by_role("alertdialog").or_(page.get_by_role("dialog")).get_by_role("button", name="Nộp", exact=True).click()
    # wait for the submit request to finish (button leaves its saving state or disappears)
    page.wait_for_function("""() => { const b = [...document.querySelectorAll('button')].find(x => x.textContent.includes('Ký và nộp'));
                                       return !b || !b.disabled; }""", timeout=30000)
    page.wait_for_timeout(1200)  # smooth scroll
    toast = page.locator("[data-sonner-toast]").all_inner_texts()
    print("info: toasts", toast)
    top = page.evaluate("document.querySelector('main').scrollTop")
    page.screenshot(path=f"{SHOTS}/after-submit.png")
    check("#6 page scrolled to top after submit", top < 50, f"scrollTop={top}")
    ctx.close()
    browser.close()

# cleanup: archive the test period so nothing stays OPEN
api(f"/api/ees/v1/periods/{test['id']}/status?status=ARCHIVED", tok, method="PATCH")
print("info: test period archived")
fails = [r for r in results if not r[1]]
print(f"\n{len(results) - len(fails)}/{len(results)} passed")
sys.exit(1 if fails else 0)
