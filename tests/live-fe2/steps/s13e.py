import importlib, traceback, live; importlib.reload(live); from live import *
try:
    page.keyboard.press("Escape"); time.sleep(1)
    log(f"tvhd2: chấm thêm {score_all(page, {'Hệ thống phản hồi ý kiến': 'mid'})} bài")
    login(page, "qlkh.test"); to_my_council(page)
    log(f"qlkh: chấm {score_all(page, {'Hệ thống phản hồi ý kiến': 'mid'}, default='good')} bài")
    page.goto(BASE + "/university/councils"); page.wait_for_load_state("networkidle"); time.sleep(2); shot(page, "s13-uni-list")
    log(text(page)[text(page).find("STT"):][:600].replace("\n"," | "))
except Exception: print(traceback.format_exc()[-1200:])
