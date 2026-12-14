import importlib, traceback, live; importlib.reload(live); from live import *
try:
    page.keyboard.press("Escape"); time.sleep(0.5)
    score_ui(page, "Nền tảng chấm bài lập trình", "good")
    page.reload(); page.wait_for_load_state("networkidle"); time.sleep(2); to_my_council(page)
    row = page.locator("tr", has_text="Nền tảng chấm bài lập trình").locator("visible=true").first
    log("Sau chấm lại: " + row.inner_text().replace("\n"," | ")); shot(page, "s5-gv4-after")
except Exception: print(traceback.format_exc()[-1500:])
