login(page, "gv5.cntt.test")
page.goto(BASE + "/council-scoring"); page.wait_for_load_state("networkidle"); time.sleep(2)
shot(page, "s4-my-councils"); log("URL " + page.url); log(text(page)[:1500].replace("\n"," | "))
log("Lỗi: " + str(page.errors[-5:]))
