import traceback
try:
    page.keyboard.press("Escape"); time.sleep(1)
    row = page.locator("tr").filter(has=page.get_by_text("absdasd", exact=True)).locator("visible=true").first
    row.get_by_role("button", name="Chấm điểm").click()
    d = page.get_by_role("dialog"); d.wait_for()
    t0 = time.time(); snaps = []
    d.locator('input[type=radio]').nth(2).check(force=True); d.locator("textarea").first.fill("Thử giữ dữ liệu")
    for k in range(10):
        v = page.evaluate("() => { const x=document.querySelector('[role=dialog]'); return [[...x.querySelectorAll('input[type=radio]')].filter(r=>r.checked).length, x.querySelector('textarea')?.value, /AI:/.test(x.innerText)] }")
        snaps.append((round(time.time()-t0,1), v)); time.sleep(0.5)
    log(str(snaps)); shot(page, "s13-reset-check")
except Exception: print(traceback.format_exc()[-1200:])
