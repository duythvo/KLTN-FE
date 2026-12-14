import importlib, live; importlib.reload(live); from live import *
page.keyboard.press("Escape"); time.sleep(0.5)
plan = {
 "gv5.cntt.test": {"Nền tảng chấm bài lập trình": "high", "Giải pháp giám sát phòng máy": "high", "Xây dựng ngân hàng câu hỏi": "good", "Ứng dụng di động tra cứu": "mid", "Hệ thống quản lý thiết bị phòng lab": "good", "Cổng thông tin việc làm": "high", "Hệ thống phản hồi ý kiến": "good"},
}
for acc, items in plan.items():
    login(page, acc); to_my_council(page)
    for title, lv in items.items(): score_ui(page, title, lv)
    page.reload(); page.wait_for_load_state("networkidle"); time.sleep(2); to_my_council(page); shot(page, f"s4-after-{acc}")
    t = text(page); i = t.find("Hồ sơ được phân công"); log("Sau khi chấm: " + t[i:i+900].replace("\n"," | "))
log("Lỗi: " + str(page.errors[-5:]))
