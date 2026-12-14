import traceback
try:
    inp = page.get_by_placeholder("Tìm theo họ tên")
    inp.click(); time.sleep(0.3); page.keyboard.type("Hùng", delay=80); time.sleep(1)
    info = page.evaluate("""() => { const i = [...document.querySelectorAll('input')].find(x => (x.placeholder||'').startsWith('Tìm theo họ tên'));
      return {value: i?.value, active: document.activeElement?.outerHTML?.slice(0,120), inDialog: !!i?.closest('[role=dialog]'), inert: !!i?.closest('[inert]'), aria: i?.closest('[aria-hidden=true]') ? 'aria-hidden' : null}; }""")
    log(str(info)); shot(page, "s11-type")
except Exception: print(traceback.format_exc()[-1200:])
