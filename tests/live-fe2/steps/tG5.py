import json
C = json.load(open("data/councils-dot1.json"))
page.goto(BASE + "/councils/" + C["cntt"]); page.wait_for_load_state("networkidle"); time.sleep(2.5)
shot(page, "G5-council-detail"); t = text(page); i = t.find("lệch"); log("Chi tiết (quanh 'lệch'): " + t[max(0,i-300):i+700].replace("\n"," | "))
log("nút: " + str([b for b in page.locator("main button").all_inner_texts() if b.strip()][:40]))
