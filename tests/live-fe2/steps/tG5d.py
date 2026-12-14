login(page, "gv_dangvien")
page.locator("header button").filter(has=page.locator("svg.lucide-bell")).first.click(); time.sleep(1.5)
shot(page, "K3-bell"); log("K3 chuông: " + str(page.locator("[role=dialog], [data-radix-popper-content-wrapper]").all_inner_texts())[:600])
page.keyboard.press("Escape")
to_my_council(page); time.sleep(1)
log("Hội đồng: " + text(page)[300:900].replace("\n"," | "))
row = page.locator("tr", has_text="Chatbot tư vấn").first
log("dòng: " + row.inner_text().replace("\n"," | "))
