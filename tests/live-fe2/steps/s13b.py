import traceback
try:
    info = page.evaluate("""() => { const d=[...document.querySelectorAll('[role=dialog]')];
      return d.map(x => ({radios:[...x.querySelectorAll('input[type=radio]')].map(r=>r.name+':'+r.checked).slice(0,12), ta:[...x.querySelectorAll('textarea')].map(t=>t.value.slice(0,15)), txt:x.innerText.slice(0,160)})) }""")
    log(str(info)); shot(page, "s13-ai-dialog")
except Exception: print(traceback.format_exc()[-1200:])
