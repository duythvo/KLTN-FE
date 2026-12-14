import importlib, live; importlib.reload(live); from live import *
common = {"Giải pháp giám sát phòng máy": "high", "Ứng dụng di động tra cứu": "mid", "Hệ thống quản lý thiết bị phòng lab": "high", "Hệ thống phản hồi ý kiến": "good"}
plan = {
 "gv1.cntt.test": {"Nền tảng chấm bài lập trình": "high", "Xây dựng ngân hàng câu hỏi": "high", "Cổng thông tin việc làm": "good", **common},
 "gv2.cntt.test": {"Nền tảng chấm bài lập trình": "good", "Xây dựng ngân hàng câu hỏi": "high", "Cổng thông tin việc làm": "high", **common},
 "gv4.cntt.test": {"Nền tảng chấm bài lập trình": "low", "Xây dựng ngân hàng câu hỏi": "good", "Cổng thông tin việc làm": "high", **common},
}
for acc, items in plan.items():
    login(page, acc); to_my_council(page)
    for title, lv in items.items(): score_ui(page, title, lv)
    page.reload(); page.wait_for_load_state("networkidle"); time.sleep(2); to_my_council(page); shot(page, f"s4-after-{acc}")
t = text(page); i = t.find("Hồ sơ được phân công"); log("Sau cùng (gv4): " + t[i:i+1100].replace("\n"," | "))
log("Lỗi: " + str(page.errors[-5:]))
