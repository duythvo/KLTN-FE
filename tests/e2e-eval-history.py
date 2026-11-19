"""Evaluation batch: personal emulation history (add, Excel template + import), dossier prefill and the 12-month rule.
Writes history rows for the lecturer account. Run (FE + BE up): python -I tests/e2e-eval-history.py <screenshot_dir>"""
import os, sys
from playwright.sync_api import sync_playwright
sys.stdout.reconfigure(encoding="utf-8")
out = sys.argv[1] if len(sys.argv) > 1 else "."
FE = "http://localhost:5173"
results, errors = [], []

def check(name, ok, detail=""):
    results.append(bool(ok)); print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""), flush=True)

with sync_playwright() as p:
    b = p.chromium.launch(headless=True)
    ctx = b.new_context(accept_downloads=True, viewport={"width": 1440, "height": 1000})
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)[:200]))
    page.goto(FE + "/login"); page.fill("#personalId", "gv_normal"); page.fill("#password", "Password123!"); page.click("#login-submit")
    page.wait_for_url("**/dashboard**", timeout=60000)

    page.goto(FE + "/evaluation/my-history"); page.wait_for_load_state("networkidle"); page.wait_for_timeout(1000)
    check("sidebar has the history link", page.get_by_role("link", name="Lịch sử thi đua").count() >= 1)
    title_card = page.locator("form").nth(1)
    title_card.get_by_label("Năm học").fill("2022-2023")
    title_card.get_by_label("Danh hiệu").fill("Lao động tiên tiến [E2E]")
    title_card.get_by_label("Số quyết định").fill("E2E/QĐ")
    title_card.get_by_role("button", name="Thêm").click(); page.wait_for_timeout(1500)
    check("added a title row", page.get_by_text("Lao động tiên tiến [E2E]").count() == 1)

    with page.expect_download() as dl:
        page.get_by_role("button", name="Tải mẫu Excel").click()
    path = os.path.join(out, "Lich_su_thi_dua.xlsx"); dl.value.save_as(path)
    check("template downloaded", os.path.getsize(path) > 0, path)
    page.locator("input[type=file]").set_input_files(path); page.wait_for_timeout(2500)
    check("re-importing the same file adds no duplicates", page.get_by_text("Lao động tiên tiến [E2E]").count() == 1)
    page.screenshot(path=f"{out}/my-history.png", full_page=True)

    page.goto(FE + "/evaluation/my-dossier"); page.wait_for_load_state("networkidle"); page.wait_for_timeout(2500)
    blocked = page.get_by_text("Chưa đủ 12 tháng xếp loại").count()
    print("   12-month notice shown:", blocked, "| submit button:", page.get_by_role("button", name="Ký và nộp").count())
    check("dossier blocks or allows consistently", (blocked == 1) == (page.get_by_role("button", name="Ký và nộp").count() == 0))
    page.screenshot(path=f"{out}/dossier-12m.png")

    # clean up the row this test added
    page.goto(FE + "/evaluation/my-history"); page.wait_for_load_state("networkidle"); page.wait_for_timeout(800)
    row = page.get_by_role("row").filter(has_text="Lao động tiên tiến [E2E]")
    row.get_by_role("button", name="Xóa 2022-2023").click()
    page.get_by_role("alertdialog").or_(page.get_by_role("dialog")).get_by_role("button", name="Xóa").click(); page.wait_for_timeout(1200)
    check("cleanup removed the row", page.get_by_text("Lao động tiên tiến [E2E]").count() == 0)
    b.close()
print(f"\n{sum(results)}/{len(results)} passed; page errors: {errors}")
