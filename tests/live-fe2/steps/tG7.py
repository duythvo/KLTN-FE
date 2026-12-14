import re
import json
C = json.load(open("data/councils-dot1.json"))
page.goto(BASE + "/councils/" + C["cntt"]); page.wait_for_load_state("networkidle"); time.sleep(2)
page.get_by_role("tab", name=re.compile("Sáng kiến")).click(); time.sleep(1.5)
r = page.locator("tr", has_text="Quy trình số hoá").first
log("dòng NO_SCORE: " + r.inner_text().replace("\n"," | ") + " | nút: " + str(r.get_by_role("button").all_inner_texts()))
shot(page, "G7-innovations-tab")
