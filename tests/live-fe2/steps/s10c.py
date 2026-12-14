import importlib, traceback, live; importlib.reload(live); from live import *
try:
    page.keyboard.press("Escape"); time.sleep(1)
    n = score_all(page, {"Hệ thống phản hồi ý kiến": "mid"}); log(f"cthd: chấm thêm {n} bài")
    login(page, "tchc.test"); time.sleep(1); shot(page, "s10-tchc-dashboard")
    log("tchc dashboard: " + text(page)[:500].replace("\n"," | "))
    log("Menu: " + page.locator("nav, aside").first.inner_text()[:600].replace("\n"," | "))
except Exception: print(traceback.format_exc()[-1500:])
