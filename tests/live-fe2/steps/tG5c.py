import re
page.get_by_role("button", name="Chấm lại").click(); time.sleep(0.8)
d = page.locator("[role=dialog], [role=alertdialog]").first
log("hộp: " + d.inner_text()[:200].replace("\n"," | "))
d.locator("textarea, input[type=text]").first.fill("Điểm tiêu chí Hiệu quả và Khả thi thấp hơn nhiều so với hội đồng, đề nghị xem lại minh chứng 18.000 lượt hỏi.")
d.get_by_role("button").filter(has_text=re.compile("Gửi|Yêu cầu|Chấm lại|Xác nhận")).last.click(); time.sleep(2.5)
log("sau: " + str(page.locator("[data-sonner-toast]").all_inner_texts()) + " | " + text(page)[-700:-300].replace("\n"," | ")); shot(page, "G5-rescore-requested")
