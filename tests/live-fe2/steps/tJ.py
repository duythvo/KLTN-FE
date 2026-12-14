login(page, "qlkh.test")
page.goto(BASE + "/innovation-rounds/recognition"); page.wait_for_load_state("networkidle"); time.sleep(2.5)
shot(page, "J-recognition"); log("Trang: " + text(page)[:1500].replace("\n"," | "))
