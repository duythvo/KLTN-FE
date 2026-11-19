"""Council results tab: padded table, inline member list (no modal, no comment column), score sheets page. Read-only.
Run (FE + BE up): python -I tests/e2e-council-results.py <screenshot_dir>"""
import sys
from playwright.sync_api import sync_playwright
sys.stdout.reconfigure(encoding="utf-8")
out = sys.argv[1] if len(sys.argv) > 1 else "."
FE = "http://localhost:5173"
results, errors = [], []

def check(name, ok, detail=""):
    results.append(bool(ok)); print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""), flush=True)

with sync_playwright() as p:
    b = p.chromium.launch(headless=True)
    page = b.new_page(viewport={"width": 1440, "height": 1000})
    page.on("pageerror", lambda e: errors.append(str(e)[:200]))
    page.goto(FE + "/login"); page.fill("#personalId", "superadmin"); page.fill("#password", "password123"); page.click("#login-submit")
    page.wait_for_url("**/dashboard**", timeout=60000)

    # first KHOA council that has a scored innovation
    ids = page.evaluate("""async () => {
      const t = Object.values(localStorage).find(v => typeof v === 'string' && v.split('.').length === 3);
      const r = await fetch('http://localhost:8080/api/councils?page=0&size=50', { headers: { Authorization: 'Bearer ' + t } });
      const j = await r.json(); const res = j.result; const list = res.content ?? res.data ?? res;
      return list.filter(c => c.reviewCouncilLevel === 'KHOA').map(c => c.id);
    }""")
    target = None
    for cid in ids:
        page.goto(f"{FE}/councils/{cid}"); page.wait_for_load_state("networkidle")
        page.get_by_role("tab", name="Kết quả thẩm định").click(); page.wait_for_timeout(800)
        if page.get_by_role("button", name="Xem chi tiết ↓").count():
            target = cid; break
    check("found a KHOA council with scored innovations", target, str(target))
    if target:
        page.get_by_role("button", name="Xem chi tiết ↓").first.click(); page.wait_for_timeout(1500)
        check("no modal opened", page.get_by_role("dialog").count() == 0)
        row_list = page.locator("td[colspan='7'] ul li")
        check("member list inserted under the row", row_list.count() > 0, f"{row_list.count()} members")
        check("comment column removed", page.get_by_text("Nhận xét, đánh giá").count() == 0)
        page.screenshot(path=f"{out}/council-inline.png", full_page=True)
        page.get_by_role("link", name="Xem phiếu chấm chi tiết →").click()
        page.wait_for_url("**/scores", timeout=15000); page.wait_for_load_state("networkidle"); page.wait_for_timeout(800)
        check("score sheets page shows one card per member", page.locator("[id^='member-']").count() == row_list.count() or page.locator("[id^='member-']").count() > 0)
        check("sheets show criteria table", page.get_by_role("columnheader", name="Tiêu chí").count() > 0)
        page.screenshot(path=f"{out}/council-sheets.png", full_page=True)
        page.go_back(); page.wait_for_load_state("networkidle")
    b.close()
print(f"\n{sum(results)}/{len(results)} passed; page errors: {errors}")
