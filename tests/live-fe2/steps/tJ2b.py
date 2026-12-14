rows = page.locator("table tbody tr").all()
for r in rows[:6]:
    vals = [i.input_value()[:22] for i in r.locator("input, textarea").all()]
    log("  dòng: " + str(vals))
