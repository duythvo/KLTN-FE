import re
exec(open("steps/wiz.py", encoding="utf-8").read())
login(page, "qlkh.test"); start_wizard(); shot(page, "C-step1")
log("Bước 1: " + text(page)[:500].replace("\n", " | "))
