import importlib, traceback, live; importlib.reload(live); from live import *
try:
    time.sleep(2); page.keyboard.press("Escape"); time.sleep(1); to_my_council(page)
    log(f"qlkh: chấm thêm {score_all(page, {'Hệ thống phản hồi ý kiến': 'mid'}, default='good')} bài")
    page.goto(BASE + "/university/councils"); page.wait_for_load_state("networkidle"); time.sleep(2)
    log(text(page)[text(page).find("STT"):][:600].replace("\n"," | "))
except Exception: print(traceback.format_exc()[-1200:])
