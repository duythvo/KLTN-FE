info = page.evaluate("""() => { const x=document.querySelector('[role=dialog]'); if(!x) return 'no dialog';
  return {checked:[...x.querySelectorAll('input[type=radio]')].filter(r=>r.checked).map(r=>r.name.slice(-6)), ta:[...x.querySelectorAll('textarea')].map(t=>t.value.slice(0,12)), tail:x.innerText.slice(-300)} }""")
log(str(info)); shot(page, "s13-stuck")
