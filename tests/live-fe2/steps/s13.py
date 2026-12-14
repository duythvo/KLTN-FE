import importlib, traceback, live; importlib.reload(live); from live import *
try:
    for acc, lv in [("tvhd2.test", "high"), ("qlkh.test", "good")]:
        login(page, acc); to_my_council(page)
        log(f"{acc}: chấm {score_all(page, {'Hệ thống phản hồi ý kiến': 'mid'}, default=lv)} bài")
    page.goto(BASE + "/university/councils"); page.wait_for_load_state("networkidle"); time.sleep(2); shot(page, "s13-uni-list")
    log(text(page)[text(page).find("STT"):][:600].replace("\n"," | "))
except Exception: print(traceback.format_exc()[-1200:])
