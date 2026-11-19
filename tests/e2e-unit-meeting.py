"""Unit meeting (Họp & bình xét cá nhân) end to end on an isolated DRAFT [TEST] period (writes to the dev DB).
Round 1: agree with self ratings (> 50% of ballots cast) -> re-rate the ones not agreed -> round 2: elect CSTĐCS (top 15% of LĐTT).
Run: python -I tests/e2e-unit-meeting.py   (backend :8080 and frontend :5173 running)"""
import json, sys, urllib.request, urllib.error, datetime as dt
from playwright.sync_api import sync_playwright
sys.stdout.reconfigure(encoding="utf-8")
BE, FE = "http://localhost:8080", "http://localhost:5173"
YEAR = sys.argv[1] if len(sys.argv) > 1 else "2093-2094"
PW = {"superadmin": "password123"}
STAFF = ["gv_normal", "gv_dangvien", "truongkhoa_cntt", "bithu_chibo", "thuky_cntt",
         "gv_cntt_01", "gv_cntt_02", "gv_cntt_03", "gv_cntt_04", "gv_cntt_05"]
results, _tok = [], {}

def token(pid):
    if pid not in _tok:
        req = urllib.request.Request(BE + "/auth/token", data=json.dumps({"personalId": pid, "password": PW.get(pid, "Password123!")}).encode(),
                                     headers={"Content-Type": "application/json"})
        _tok[pid] = json.loads(urllib.request.urlopen(req, timeout=60).read())["result"]["token"]
    return _tok[pid]

def call(pid, method, path, body=None):
    req = urllib.request.Request(BE + path, method=method, data=json.dumps(body).encode() if body is not None else (b"" if method in ("POST", "PUT") else None),
                                 headers={"Content-Type": "application/json", "Authorization": "Bearer " + token(pid)})
    try:
        return 200, json.loads(urllib.request.urlopen(req, timeout=60).read() or b"{}").get("result")
    except urllib.error.HTTPError as e:
        try: msg = json.loads(e.read()).get("message")
        except Exception: msg = ""
        return e.code, msg

def check(name, ok, detail=""):
    results.append(bool(ok))
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""), flush=True)

def iso(d): return d.isoformat() + "T00:00:00.000Z"
today = dt.date.today()

# ── setup: DRAFT test period, seeded dossiers for the 10 CNTT accounts ─────
period = next((p for p in call("superadmin", "GET", "/api/ees/v1/periods")[1] if p["academicYear"] == YEAR), None)
if period:
    sys.exit(f"Period {YEAR} already exists (rounds can run once per period); pass another year, e.g. 2092-2093")
code, period = call("superadmin", "POST", "/api/ees/v1/periods", {
    "academicYear": YEAR, "name": "[TEST] Kiểm thử họp bình xét", "startDate": iso(today - dt.timedelta(days=330)),
    "personalDeadline": iso(today + dt.timedelta(days=7)), "unitDeadline": iso(today + dt.timedelta(days=14)), "endDate": iso(today + dt.timedelta(days=30))})
check("create DRAFT test period", code == 200, str(period)[:120])
pid = period["id"]
check("seed 10 submitted dossiers", call("superadmin", "POST", f"/api/ees/v1/dev/seed-department-evaluations?departmentCode=CNTT&periodId={pid}")[0] == 200)
dept = call("thuky_cntt", "GET", "/users/my-info")[1]
dept_id = dept.get("departmentId") or next(d["id"] for d in call("superadmin", "GET", "/api/departments?size=100")[1]["content"] if d["departmentName"] == dept["departmentName"])
evals = {e["personalId"]: e for e in call("thuky_cntt", "GET", f"/api/ees/v1/personal-evaluations/department/{dept_id}?periodId={pid}")[1]}
U = "/api/ees/v1/voting/unit-sessions"

def vote(pid_, session, disagree_with=()):
    s = call(pid_, "GET", f"{U}/current?periodId={pid}&departmentId={dept_id}&kind={session['kind']}")[1]
    votes = [{"candidateId": c["id"], "voteChoice": "DISAGREE" if c["nomineeId"] in disagree_with else "AGREE"} for c in s["candidates"] if not (c.get("isRecused") or c.get("recused"))]
    return call(pid_, "POST", f"/api/ees/v1/voting/sessions/{session['id']}/vote", {"votes": votes})[0]

# ── round 2 cannot start before round 1 ───────────────────────────────────
code, msg = call("thuky_cntt", "POST", U, {"periodId": pid, "departmentId": dept_id, "kind": "UNIT_CSTDCS", "durationMinutes": 15})
check("round 2 refused before round 1", code != 200, msg)

# ── round 1 ───────────────────────────────────────────────────────────────
code, r1 = call("thuky_cntt", "POST", U, {"periodId": pid, "departmentId": dept_id, "kind": "UNIT_RATING", "durationMinutes": 15})
check("open round 1", code == 200 and r1["kind"] == "UNIT_RATING", f"{len(r1['candidates'])} người được xét" if code == 200 else r1)
check("round 1 lists everyone who declared", code == 200 and len(r1["candidates"]) == len([e for e in evals.values() if e["status"] not in ("DRAFT", "RETURNED")]))
code, msg = call("thuky_cntt", "PUT", f"/api/ees/v1/voting/unit-ratings/{evals['gv_cntt_01']['id']}", {"rating": "HOAN_THANH_TOT_NHIEM_VU", "note": ""})
check("re-rating refused while round 1 is open", code != 200, msg)

# UI: a lecturer sees the meeting on the workflow page and votes from "Bỏ phiếu bình xét đơn vị"
with sync_playwright() as p:
    b = p.chromium.launch(headless=True); page = b.new_page(viewport={"width": 1366, "height": 900})
    errs = []; page.on("pageerror", lambda e: errs.append(str(e)[:200]))
    page.goto(FE + "/login"); page.fill("#personalId", "gv_cntt_02"); page.fill("#password", "Password123!"); page.click("#login-submit")
    page.wait_for_url("**/dashboard**", timeout=60000)
    page.goto(FE + "/evaluation/workflow"); page.wait_for_load_state("networkidle")
    banner = page.get_by_text("Đang bỏ phiếu: Vòng 1 · Biểu quyết xếp loại")
    banner.first.wait_for(timeout=15000)
    check("workflow page shows the open meeting", banner.count() >= 1)
    page.get_by_role("link", name="Vào bỏ phiếu").first.click(); page.wait_for_url("**/evaluation/unit-voting**")
    page.get_by_text("Tự xếp loại").first.wait_for(timeout=15000)
    page.get_by_role("radiogroup", name="Ý kiến cho ThS. Đỗ Tuấn Anh (GV)").get_by_role("radio", name="Không đồng ý").click()
    page.get_by_role("button", name="Gửi phiếu").click()
    page.get_by_text("bạn đã bỏ phiếu").wait_for(timeout=15000)
    page.screenshot(path="tests/e2e-unit-meeting-ballot.png", full_page=True)
    check("lecturer votes on the UI ballot", True)
    check("no page errors (voter)", not errs, str(errs))
    b.close()

# the rest vote by API: 6 others also disagree with gv_cntt_01 and gv_cntt_04
for i, who in enumerate(s for s in STAFF if s != "gv_cntt_02"):
    against = ("gv_cntt_01", "gv_cntt_04") if i < 6 else ()
    check(f"{who} votes round 1", vote(who, r1, against) == 200)
check("double vote refused", vote("gv_normal", r1) != 200)
code, r1 = call("thuky_cntt", "POST", f"/api/ees/v1/voting/sessions/{r1['id']}/close")
cands = {c["nomineeId"]: c for c in r1["candidates"]}
check("close round 1: 10 ballots cast", r1["totalParticipatedVoters"] == 10, str(r1["totalParticipatedVoters"]))
check("gv_cntt_01 not agreed (≤ 50%)", cands["gv_cntt_01"]["isPassed"] is False, f"{cands['gv_cntt_01']['agreeVotes']} đồng ý, {cands['gv_cntt_01']['voteRatio']}%")
check("gv_cntt_04 not agreed (≤ 50%)", cands["gv_cntt_04"]["isPassed"] is False)
check("gv_normal agreed (> 50%)", cands["gv_normal"]["isPassed"] is True, f"{cands['gv_normal']['voteRatio']}%")

code, msg = call("thuky_cntt", "POST", U, {"periodId": pid, "departmentId": dept_id, "kind": "UNIT_CSTDCS", "durationMinutes": 15})
check("round 2 refused while 2 people wait for re-rating", code != 200, msg)
code, msg = call("thuky_cntt", "PUT", f"/api/ees/v1/voting/unit-ratings/{evals['gv_cntt_01']['id']}", {"rating": "HOAN_THANH_NHIEM_VU", "note": "  "})
check("downgrade without a note refused", code != 200, msg)
check("downgrade gv_cntt_01 with a note", call("thuky_cntt", "PUT", f"/api/ees/v1/voting/unit-ratings/{evals['gv_cntt_01']['id']}",
                                             {"rating": "HOAN_THANH_NHIEM_VU", "note": "[TEST] chưa đạt định mức giờ chuẩn"})[0] == 200)
check("keep gv_cntt_04 at 'tốt' (no note needed)", call("thuky_cntt", "PUT", f"/api/ees/v1/voting/unit-ratings/{evals['gv_cntt_04']['id']}",
                                                      {"rating": "HOAN_THANH_TOT_NHIEM_VU", "note": ""})[0] == 200)
code, msg = call("thuky_cntt", "PUT", f"/api/ees/v1/voting/unit-ratings/{evals['gv_normal']['id']}", {"rating": "HOAN_THANH_NHIEM_VU", "note": "x"})
check("re-rating someone who was agreed is refused", code != 200, msg)

# ── round 2 ───────────────────────────────────────────────────────────────
code, r2 = call("thuky_cntt", "POST", U, {"periodId": pid, "departmentId": dept_id, "kind": "UNIT_CSTDCS", "durationMinutes": 15})
names = sorted(c["nomineeId"] for c in r2["candidates"]) if code == 200 else r2
check("open round 2 with the CSTĐCS applicants rated tốt+", names == ["gv_cntt_04", "gv_dangvien", "truongkhoa_cntt"], str(names))
for i, who in enumerate(STAFF):
    against = ("truongkhoa_cntt", "gv_cntt_04") if i < 4 else ("gv_cntt_04",) if i < 7 else ()
    vote(who, r2, against)
code, r2 = call("thuky_cntt", "POST", f"/api/ees/v1/voting/sessions/{r2['id']}/close")
elected = [c["nomineeId"] for c in r2["candidates"] if c["isPassed"]]
ranked = sorted(r2["candidates"], key=lambda c: -c["agreeVotes"])
# quota = floor(15% x active members of the unit); round 2 counts every member as an eligible voter
quota = r2["totalEligibleVoters"] * 15 // 100
check(f"quota is floor({r2['totalEligibleVoters']} members x 15%) = {quota}", f"Chỉ tiêu CSTĐCS: {quota}" in (r2.get("note") or ""), r2.get("note"))
want = [c["nomineeId"] for c in ranked[:quota] if c["agreeVotes"] > 0]
check("top agree votes elected", sorted(elected) == sorted(want), f"{[(c['nomineeId'], c['agreeVotes'], c['isPassed']) for c in ranked]}")
dossier = call("thuky_cntt", "GET", f"/api/ees/v1/emulation-dossiers?periodId={pid}&departmentId={dept_id}")[1]
noms = {n["personalId"]: n for n in dossier["nominations"] if n["awardTitle"] == "TITLE_CSTDCS"}
check("dossier nominations carry the real votes", all(noms[c["nomineeId"]]["isRecommended"] == c["isPassed"]
      and noms[c["nomineeId"]]["voteCount"] == c["agreeVotes"] for c in ranked),
      str({k: (v["voteCount"], v["voteTotal"], v["isRecommended"]) for k, v in noms.items()}))
ev = {e["personalId"]: e for e in call("thuky_cntt", "GET", f"/api/ees/v1/personal-evaluations/department/{dept_id}?periodId={pid}")[1]}
check("unit rating + note saved on the dossier", ev["gv_cntt_01"]["unitRating"] == "HOAN_THANH_NHIEM_VU" and "[TEST]" in (ev["gv_cntt_01"]["unitRatingNote"] or ""))

# UI: the faculty admin sees the result table on "Họp & bình xét cá nhân"
with sync_playwright() as p:
    b = p.chromium.launch(headless=True); page = b.new_page(viewport={"width": 1440, "height": 1000})
    errs = []; page.on("pageerror", lambda e: errs.append(str(e)[:200]))
    page.goto(FE + "/login"); page.fill("#personalId", "thuky_cntt"); page.fill("#password", "Password123!"); page.click("#login-submit")
    page.wait_for_url("**/dashboard**", timeout=60000)
    page.goto(FE + "/unit/voting-room"); page.wait_for_url("**/unit/quality-evaluation**"); page.wait_for_load_state("networkidle")
    page.get_by_role("combobox", name="Đợt đánh giá").click()
    page.get_by_role("option", name=YEAR).first.click(); page.wait_for_load_state("networkidle")
    page.get_by_text(f"Danh sách Chiến sĩ thi đua cơ sở ({len(elected)})").wait_for(timeout=20000)
    check(f"result list shows {len(elected)} CSTĐCS", True)
    page.get_by_text("Bình xét cá nhân (10)").wait_for(timeout=20000)  # dossiers load after the period switch
    check("table lists the 10 dossiers", True)
    with page.expect_download(timeout=30000) as dl:
        page.get_by_role("button", name="Mẫu 06").first.click()
    check("Mẫu 06 downloads from the row", dl.value.suggested_filename.startswith("06_Bao_cao_CSTDCS"), dl.value.suggested_filename)
    with page.expect_download(timeout=30000) as dl:
        page.get_by_role("button", name="Mẫu 01").first.click()
    check("Mẫu 01 downloads from the row", dl.value.suggested_filename.startswith("01_Phieu"), dl.value.suggested_filename)
    page.screenshot(path="tests/e2e-unit-meeting-panel.png", full_page=True)
    check("no page errors (admin)", not errs, str(errs))
    b.close()

call("superadmin", "PATCH", f"/api/ees/v1/periods/{pid}/status?status=ARCHIVED")
print(f"\n{sum(results)}/{len(results)} passed")
sys.exit(0 if all(results) else 1)
