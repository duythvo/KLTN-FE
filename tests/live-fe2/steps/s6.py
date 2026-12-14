import importlib, traceback, live; importlib.reload(live); from live import *
base = [("Mô hình dự báo sinh viên", "high"), ("Trợ lý ảo tóm tắt", "high"), ("Ứng dụng chatbot AI", "good"), ("Hệ thống điểm danh", "high"),
        ("Ứng dụng blockchain", "good"), ("ab", "high"), ("abc", "good"), ("absdasd", "high")]
plan = {a: list(base) for a in ["gv3.cntt.test", "gv8.cntt.test", "gv6.cntt.test", "tk.cntt.test", "gv7.cntt.test"]}
plan["gv7.cntt.test"] = [(t, "low" if t.startswith("Trợ lý") else lv) for t, lv in base]
try:
    for acc, items in plan.items():
        login(page, acc); to_my_council(page)
        for title, lv in items: score_ui(page, title, lv, exact=title in ("ab", "abc", "absdasd"))
    page.reload(); page.wait_for_load_state("networkidle"); time.sleep(2); to_my_council(page); shot(page, "s6-after-hd1")
    t = text(page); i = t.find("Hồ sơ được phân công"); log("HĐ1 (gv7 xem): " + t[i:i+1400].replace("\n"," | "))
except Exception: print(traceback.format_exc()[-1500:])
log("Lỗi: " + str(page.errors[-5:]))
