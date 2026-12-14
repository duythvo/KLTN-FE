import importlib, traceback, live; importlib.reload(live); from live import *
try:
    for acc in ["tvhd1.test", "tchc.test", "tvhd3.test", "cthd.test", "tvhd2.test", "qlkh.test"]:
        login(page, acc); to_my_council(page)
        n = score_all(page, {"Hệ thống phản hồi ý kiến": "mid"}, default="good" if acc in ("tchc.test", "qlkh.test") else "high")
        log(f"{acc}: chấm {n} bài")
    page.reload(); page.wait_for_load_state("networkidle"); time.sleep(2); to_my_council(page); shot(page, "s10-after")
    t = text(page); i = t.find("Hồ sơ được phân công"); log("HĐ2 Trường (qlkh xem): " + t[i:i+1200].replace("\n"," | "))
except Exception: print(traceback.format_exc()[-1500:])
log("Lỗi: " + str(page.errors[-3:]))
