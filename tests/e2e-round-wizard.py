"""Round creation wizard: admin sees the faculty list, no top "Tiếp theo", chained phase dates, template step,
Vietnamese review, round created as DRAFT with templates ACTIVE (creates a [TEST] round on the dev DB).
Run (FE + BE up): python -I tests/e2e-round-wizard.py <screenshot_dir>"""
import datetime as dt, json, sys, urllib.request
from playwright.sync_api import sync_playwright
sys.stdout.reconfigure(encoding="utf-8")
out = sys.argv[1] if len(sys.argv) > 1 else "."
FE, BE = "http://localhost:5173", "http://localhost:8080"
results = []

def check(name, ok, detail=""):
    results.append(bool(ok)); print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""), flush=True)

def get(path):
    tok = json.loads(urllib.request.urlopen(urllib.request.Request(BE + "/auth/token", data=json.dumps(
        {"personalId": "superadmin", "password": "password123"}).encode(), headers={"Content-Type": "application/json"})).read())["result"]["token"]
    return json.loads(urllib.request.urlopen(urllib.request.Request(BE + path, headers={"Authorization": "Bearer " + tok})).read())["result"]

today = dt.date.today()
start, end = today + dt.timedelta(days=10), today + dt.timedelta(days=60)
day = lambda n: (start + dt.timedelta(days=n)).isoformat()
round_id = None
errors = []
with sync_playwright() as p:
    b = p.chromium.launch(headless=True); page = b.new_page(viewport={"width": 1440, "height": 1000})
    page.on("pageerror", lambda e: errors.append(str(e)[:200]))
    page.goto(FE + "/login"); page.fill("#personalId", "superadmin"); page.fill("#password", "password123"); page.click("#login-submit")
    page.wait_for_url("**/dashboard**", timeout=60000)
    page.evaluate("() => localStorage.removeItem('kltn_innovation_round_wizard_draft')")

    page.goto(FE + "/innovation-rounds"); page.wait_for_load_state("networkidle")
    check("#1 admin sidebar has faculty 'Danh sách sáng kiến'", page.locator("aside a[href='/faculty/innovations']").count() > 0)

    page.goto(FE + "/innovation-rounds?tab=create"); page.wait_for_load_state("networkidle"); page.wait_for_timeout(1000)
    check("#2 no 'Tiếp theo' in the top bar", page.locator("div.border-b.pb-2").first.get_by_role("button", name="Tiếp theo").count() == 0)
    check("wizard has 5 steps", page.get_by_text("Bước 1/5").count() > 0)

    # step 1 & 2
    d = page.locator("input[type=date]"); d.nth(0).fill(start.isoformat()); d.nth(1).fill(end.isoformat())
    page.get_by_role("button", name="Tiếp theo").last.click(); page.wait_for_timeout(800)
    page.get_by_role("button", name="Tiếp theo").last.click(); page.wait_for_timeout(800)

    # step 3: chained dates
    def pick(n):
        page.get_by_text(f"Giai đoạn {n}", exact=True).first.click(); page.wait_for_timeout(300)
    def dates():
        x = page.locator("input[type=date]"); return x.nth(x.count() - 2).input_value(), x.nth(x.count() - 1).input_value()
    def set_end(v):
        page.locator("input[type=date]").last.fill(v); page.wait_for_timeout(300)
    pick(1); s1, _ = dates()
    check("#4 phase 1 starts with the round", s1 == start.isoformat(), s1)
    set_end(day(9)); pick(2); s2, _ = dates()
    check("#4 phase 2 starts the day after phase 1 ends", s2 == day(10), s2)
    set_end(day(14)); pick(3); s3, _ = dates()
    check("#4 phase 3 chained too", s3 == day(15), s3)
    set_end(day(50))
    page.get_by_role("button", name="Thêm giai đoạn").click(); page.wait_for_timeout(500)
    ns, ne = dates()
    pick(4); s4, _ = dates()
    check("#4 the phase after the added one is pushed back", s4 == (dt.date.fromisoformat(ne) + dt.timedelta(days=1)).isoformat() if ne else False, s4)
    span = (dt.date.fromisoformat(ne) - dt.date.fromisoformat(ns)).days + 1 if ns and ne else -1
    check("#4 an added phase gets at most a week", 0 < span <= 7, f"{ns}..{ne} ({span} days)")
    page.screenshot(path=f"{out}/wiz-s3-chained.png", full_page=True)
    problems = page.locator("li").filter(has_text="GĐ ").all_inner_texts()
    if problems: print("   phase errors:", problems[:4])
    page.get_by_role("button", name="Tiếp theo").last.click(); page.wait_for_timeout(1000)

    # step 4: templates
    check("#7 step 4 is 'Biểu mẫu'", page.get_by_text("Bước 4: Biểu mẫu áp dụng cho đợt").count() > 0)
    for name in ["Mau_01. Đơn đề nghị xét sáng kiến", "Mẫu 2 - Báo cáo mô tả sáng kiến"]:
        page.get_by_label(f"Chọn mẫu {name}").check()
    check("#7 two templates picked", page.get_by_text("Đã chọn 2 mẫu").count() > 0)
    check("#7 no missing-form warning with Mẫu 1 + Mẫu 2", page.get_by_text("giảng viên cần cả Mẫu 1").count() == 0)
    page.screenshot(path=f"{out}/wiz-s4.png", full_page=True)
    page.get_by_role("button", name="Tiếp theo").last.click(); page.wait_for_timeout(800)

    # step 5: review in Vietnamese, then create
    review = page.locator("main").last.inner_text()
    english = [w for w in ["SUBMISSION", "SCORING", "ANNOUNCEMENT", "Deadline"] if w in review]
    check("#5 review has no English phase types", not english, str(english))
    check("#7 review lists the templates", "biểu mẫu áp dụng (2)" in review.lower())
    page.screenshot(path=f"{out}/wiz-s5.png", full_page=True)
    with page.expect_response(lambda r: r.url.endswith("/api/innovation-rounds") and r.request.method == "POST") as resp:
        page.get_by_role("button", name="Tạo đợt").last.click()
    round_id = (resp.value.json().get("result") or {}).get("innovationRound", {}).get("id")
    page.wait_for_timeout(6000)
    b.close()

if round_id:
    status = get(f"/api/innovation-rounds/{round_id}")["innovationRound"]["innovationRoundStatus"]
    check("#7 round created and NOT activated", status == "DRAFT", status)
    tpls = get(f"/api/form-templates?innovationRoundId={round_id}")
    print("   round templates:", [(t["name"], t["status"]) for t in tpls])
    check("#7 both templates attached and ACTIVE", len(tpls) == 2 and all(t["status"] == "ACTIVE" for t in tpls))
    open(out + "/wizard_round_id.txt", "w").write(round_id)
else:
    check("#7 round created", False, "no id in response")
print(f"\n{sum(results)}/{len(results)} passed; page errors: {errors}")
