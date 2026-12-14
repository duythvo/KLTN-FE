r = page.evaluate("""async () => {
  const t = localStorage.getItem('kltn_token');
  const res = await fetch('https://api.rushcord.click/api/innovations/statistics?scope=FACULTY&roundId=345c9865-a908-4fc3-872a-1dead0ce7202', {headers:{Authorization:'Bearer '+t}});
  const j = (await res.json()).result; return {submitted:j.submitted, total:j.total, waitingKhoa:j.waitingKhoa, tracking:j.trackingOnly, ratios:j.ratios, monthly:j.monthly?.slice(-2)};
}""")
log(str(r)); time.sleep(2); log("Màn hình: " + text(page)[:300].replace("\n"," | "))
