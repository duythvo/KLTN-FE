page.goto(BASE + "/councils/plan?level=KHOA"); page.wait_for_load_state("networkidle"); time.sleep(2)
shot(page, "s3-plan-open"); log("Plan: " + text(page)[:900].replace("\n", " | "))
log("Lỗi: " + str(page.errors[-5:]))
