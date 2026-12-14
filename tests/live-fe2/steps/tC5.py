import re
exec(open("steps/wiz.py", encoding="utf-8").read())
for n in ["Mẫu 01 - Đơn đề nghị công nhận sáng kiến", "Mẫu 02 - Báo cáo mô tả sáng kiến"]:
    page.get_by_label(f"Chọn mẫu {n}").check(); time.sleep(0.3)
next_btn().click(); time.sleep(1.5); shot(page, "C-step5")
log("Bước 5: " + text(page)[300:1400].replace("\n"," | "))
