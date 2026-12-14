import re
exec(open("steps/wiz.py", encoding="utf-8").read())
shot(page, "C-step3"); log("đang ở: " + page.get_by_text(re.compile("Bước \d/5")).first.inner_text())
if "3/5" not in page.get_by_text(re.compile("Bước \d/5")).first.inner_text(): next_btn().click(); time.sleep(1)
# C2: giai đoạn chồng nhau
phase(0, start="2026-12-14", end="2026-12-20")
phase(1, start="2026-12-18", end="2026-12-27")
log("C2 chồng thời gian: '" + step3_error() + "' Tiếp theo bật=" + str(next_btn().is_enabled())); shot(page, "C2-overlap")
# C3: giai đoạn vượt ngày kết thúc đợt
phase(1, start="2026-12-21", end="2027-01-20")
log("C3 vượt khung: '" + step3_error() + "' Tiếp theo bật=" + str(next_btn().is_enabled())); shot(page, "C3-outside")
# Lịch đúng: Nộp, Chấm Khoa, Chấm Trường, Công bố
phase(1, start="2026-12-21", end="2026-12-27")
phase(2, ptype="Chấm điểm", level=None, start="2026-12-28", end="2027-01-03")
log("  sau đổi GĐ3: " + page.locator("section[aria-labelledby=phase-list-heading]").inner_text()[:400].replace("\n"," | "))
log("C4 thiếu Công bố: '" + step3_error() + "' Tiếp theo bật=" + str(next_btn().is_enabled())); shot(page, "C4-missing-announcement")
