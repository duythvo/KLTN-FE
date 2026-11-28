"""Checks for the second UI batch (read-only except opening dialogs; nothing is deleted or created).
Run (FE + BE up): python -I tests/e2e-ui-batch2.py <screenshot_dir>"""
import datetime as dt, sys
from playwright.sync_api import sync_playwright
sys.stdout.reconfigure(encoding="utf-8")
out = sys.argv[1] if len(sys.argv) > 1 else "."
FE = "http://localhost:5173"
results, errors = [], []

def check(name, ok, detail=""):
    results.append(bool(ok)); print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""), flush=True)

def login(page, pid, pw):
    page.goto(FE + "/login"); page.fill("#personalId", pid); page.fill("#password", pw); page.click("#login-submit")
    page.wait_for_url("**/dashboard**", timeout=60000)

with sync_playwright() as p:
    b = p.chromium.launch(headless=True)
    page = b.new_page(viewport={"width": 1440, "height": 1000})
    page.on("pageerror", lambda e: errors.append(str(e)[:200]))
    login(page, "superadmin", "password123")

    # faculty list: stage filter in the toolbar, "all" by default, filtering done by the API
    reqs = []
    page.on("request", lambda r: reqs.append(r.url) if "/api/innovations/department?" in r.url else None)
    page.goto(FE + "/faculty/innovations"); page.wait_for_load_state("networkidle")
    check("stage tabs replaced by a select", page.get_by_role("tab").count() == 0 and page.get_by_label("Giai đoạn").count() == 1)
    check("default is 'Tất cả giai đoạn'", "Tất cả giai đoạn" in page.get_by_label("Giai đoạn").inner_text())
    check("default request sends no stage", reqs and "stage=" not in reqs[-1], reqs[-1] if reqs else "no request")
    page.get_by_label("Giai đoạn").click(); page.get_by_role("option").filter(has_text="Đã chuyển Trường").click()
    page.wait_for_load_state("networkidle")
    check("choosing a stage asks the API with stage=forwarded", any("stage=forwarded" in u for u in reqs), reqs[-1])
    page.screenshot(path=f"{out}/b2-faculty.png")

    # delete confirm: new layout (cancel only, nothing deleted)
    page.goto(FE + "/innovation-rounds?tab=list"); page.wait_for_load_state("networkidle"); page.wait_for_timeout(800)
    page.get_by_title("Xóa đợt sáng kiến").first.click()
    dlg = page.get_by_role("dialog"); dlg.wait_for()
    check("confirm title is a question", "Xóa đợt sáng kiến?" in dlg.inner_text())
    check("confirm buttons are 'Hủy' + 'Xóa đợt'", dlg.get_by_role("button", name="Hủy", exact=True).count() == 1 and dlg.get_by_role("button", name="Xóa đợt").count() == 1)
    page.screenshot(path=f"{out}/b2-confirm.png")
    dlg.get_by_role("button", name="Hủy", exact=True).click()

    # templates tab opens on the current round
    page.goto(FE + "/innovation-rounds?tab=templates"); page.wait_for_load_state("networkidle"); page.wait_for_timeout(1500)
    check("templates tab shows a round's templates without picking", "roundId=" in page.url or page.get_by_text("Mau_01. Đơn đề nghị xét sáng kiến").count() > 0, page.url)
    page.screenshot(path=f"{out}/b2-templates.png")

    # wizard step 2 headers + library scoring, step 3 added phase has no dates
    page.evaluate("() => localStorage.removeItem('kltn_innovation_round_wizard_draft')")
    page.goto(FE + "/innovation-rounds?tab=create"); page.wait_for_load_state("networkidle"); page.wait_for_timeout(800)
    t = dt.date.today(); d = page.locator("input[type=date]")
    d.nth(0).fill((t + dt.timedelta(days=10)).isoformat()); d.nth(1).fill((t + dt.timedelta(days=60)).isoformat())
    page.get_by_role("button", name="Tiếp theo").last.click(); page.wait_for_timeout(1000)
    heads = [h.strip() for h in page.locator("h3").all_inner_texts()]
    check("step 2 has 3 uniform section headers", all(x in heads for x in ["Thông tin quyết định", "Nội dung hướng dẫn (Điều 4)", "Thang điểm của đợt"]), str(heads))
    check("scoring section offers a library picker", page.get_by_label("Chỉ lấy thang điểm từ quyết định khác").count() == 1)
    page.screenshot(path=f"{out}/b2-step2.png", full_page=True)
    page.get_by_role("button", name="Tiếp theo").last.click(); page.wait_for_timeout(800)
    page.get_by_text("Giai đoạn 1", exact=True).first.click(); page.wait_for_timeout(300)
    s1 = page.locator("input[type=date]").nth(-2).input_value()
    check("phase 1 starts on the round's first day", s1 == (t + dt.timedelta(days=10)).isoformat(), s1)
    page.get_by_role("button", name="Thêm giai đoạn").click(); page.wait_for_timeout(500)
    ns, ne = page.locator("input[type=date]").nth(-2).input_value(), page.locator("input[type=date]").nth(-1).input_value()
    check("an added phase has no pre-filled dates", not ns and not ne, f"{ns!r} {ne!r}")
    page.evaluate("() => localStorage.removeItem('kltn_innovation_round_wizard_draft')")

    # lecturer: create page names the upcoming round
    ctx = b.new_context(); lp = ctx.new_page()
    login(lp, "gv_normal", "Password123!")
    lp.goto(FE + "/innovations/create"); lp.wait_for_load_state("networkidle"); lp.wait_for_timeout(1500)
    txt = lp.locator("[data-wizard-blocked], [data-innovation-wizard]").first.inner_text() if lp.locator("[data-wizard-blocked], [data-innovation-wizard]").count() else lp.content()[:300]
    print("   create page:", txt[:200].replace("\n", " | "))
    lp.screenshot(path=f"{out}/b2-create.png")
    b.close()
print(f"\n{sum(results)}/{len(results)} passed; page errors: {errors}")
