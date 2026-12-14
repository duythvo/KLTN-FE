import traceback
try:
    page.keyboard.press("Escape"); time.sleep(1)
    row = page.locator("tr").filter(has=page.get_by_text("absdasd", exact=True)).locator("visible=true").first
    row.get_by_role("button", name="Chấm điểm").click()
    d = page.get_by_role("dialog").filter(has_text="absdasd"); d.wait_for(); time.sleep(0.8)
    names = []
    for i in d.locator('input[type="radio"]').all():
        n = i.get_attribute("name")
        if n not in names: names.append(n)
    log("names: " + str(names))
    for n, k in zip(names, (2, 2, 3)):
        loc = d.locator(f'input[name="{n}"]').nth(k); loc.check(force=True)
        log(f"  {n[-6:]} → checked={loc.is_checked()}")
    st = lambda: page.evaluate("() => { const x=document.querySelector('[role=dialog]'); return [...x.querySelectorAll('input[type=radio]')].filter(r=>r.checked).length }")
    log(f"ngay sau: {st()}"); time.sleep(2); log(f"sau 2s: {st()}")
except Exception: print(traceback.format_exc()[-1200:])
