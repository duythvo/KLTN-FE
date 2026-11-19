"""Emulation/evaluation flow end to end on an isolated [TEST] period (writes to the dev DB).
Run: python -I tests/e2e-evaluation-flow.py
Prints every step with PASS/FAIL against the expected outcome; continues after failures."""
import json, sys, urllib.request, urllib.error, datetime as dt
sys.stdout.reconfigure(encoding="utf-8")
BE = "http://localhost:8080"
YEAR = sys.argv[1] if len(sys.argv) > 1 else "2096-2097"
PW = {"superadmin": "password123", "giangvien": "password123"}
SIG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="
results = []
_tok = {}

def token(pid):
    if pid not in _tok:
        req = urllib.request.Request(BE + "/auth/token", data=json.dumps({"personalId": pid, "password": PW.get(pid, "Password123!")}).encode(),
                                     headers={"Content-Type": "application/json"})
        _tok[pid] = json.loads(urllib.request.urlopen(req, timeout=60).read())["result"]["token"]
    return _tok[pid]

def call(pid, method, path, body=None):
    req = urllib.request.Request(BE + path, method=method, data=json.dumps(body).encode() if body is not None else (b"" if method == "POST" else None),
                                 headers={"Content-Type": "application/json", "Authorization": "Bearer " + token(pid)})
    try:
        return 200, json.loads(urllib.request.urlopen(req, timeout=60).read() or b"{}").get("result")
    except urllib.error.HTTPError as e:
        try: msg = json.loads(e.read()).get("message")
        except Exception: msg = ""
        return e.code, msg

def step(name, got, want_ok=True, detail=""):
    code, res = got
    ok = (code == 200) == want_ok
    results.append(ok)
    shown = res if code != 200 else (detail or "")
    print(("PASS " if ok else "FAIL ") + f"{name}: {code} {str(shown)[:220]}", flush=True)
    return res if code == 200 else None

def iso(d): return d.isoformat() + "T00:00:00.000Z"
today = dt.date.today()

# ── GĐ0: period + monthly ratings ─────────────────────────────────────────
for p in call("superadmin", "GET", "/api/ees/v1/periods")[1] or []:
    if p["status"] == "OPEN": call("superadmin", "PATCH", f"/api/ees/v1/periods/{p['id']}/status?status=CLOSED")
period = next((p for p in call("superadmin", "GET", "/api/ees/v1/periods")[1] if p["academicYear"] == YEAR), None)
if not period:
    period = step("admin creates period (DRAFT)", call("superadmin", "POST", "/api/ees/v1/periods", {
        "academicYear": YEAR, "name": "[TEST] Đợt kiểm thử luồng thi đua", "startDate": iso(today - dt.timedelta(days=330)),
        "personalDeadline": iso(today + dt.timedelta(days=7)), "unitDeadline": iso(today + dt.timedelta(days=14)),
        "endDate": iso(today + dt.timedelta(days=30))}))
pid_ = period["id"]
step("admin opens period", call("superadmin", "PATCH", f"/api/ees/v1/periods/{pid_}/status?status=OPEN"))
call("superadmin", "POST", f"/api/ees/v1/periods/{pid_}/end-stage-early", {"stage": "STAGE_1_INDIVIDUAL", "action": "REOPEN_STAGE"})

uid = {p: call("superadmin", "GET", f"/users/by-personal-id/{p}")[1]["id"] for p in ["gv_normal", "gv_dangvien", "giangvien", "gv_cntt_01"]}
months = [(today.replace(day=1) - dt.timedelta(days=30 * i)) for i in range(12)]
bad = 0
for p in ["gv_normal", "gv_dangvien", "giangvien"]:
    for m in months:
        c, _ = call("superadmin", "POST", "/api/ees/v1/monthly-ratings", {"userId": uid[p], "periodId": pid_, "month": m.month, "year": m.year, "rating": "A"})
        bad += c != 200
step("admin enters 12 monthly A ratings for 3 staff", (200 if not bad else 400, f"{bad} failed"))
step("lecturer cannot enter monthly ratings", call("gv_normal", "POST", "/api/ees/v1/monthly-ratings",
     {"userId": uid["gv_normal"], "periodId": pid_, "month": months[0].month, "year": months[0].year, "rating": "D"}), want_ok=False)

# ── GĐ1: individual self-evaluation ───────────────────────────────────────
def submit(p, rating, titles, ok=True, label=""):
    return step(f"{p} submits ({rating}, {titles}){label}", call(p, "POST", "/api/ees/v1/personal-evaluations/submit", {
        "periodId": pid_, "formType": "MAU_01_VIEN_CHUC", "selfRating": rating, "registeredTitles": titles,
        "strengths": "[TEST] ưu điểm", "weaknesses": "[TEST] hạn chế", "remedies": "[TEST] khắc phục", "signatureUrl": SIG}), ok)
for p in ["gv_normal", "gv_dangvien", "giangvien", "gv_cntt_01"]:
    call("superadmin", "POST", f"/api/ees/v1/dev/reset-my-evaluation?personalId={p}&periodId={pid_}")
for p in ["gv_normal", "gv_dangvien", "giangvien", "gv_cntt_01"]:
    c, e = call(p, "GET", f"/api/ees/v1/evaluation/eligibility/me?periodId={pid_}")
    print(f"     eligibility {p}: {c} " + (json.dumps({k: e.get(k) for k in ('eligibleLdtt', 'eligibleForEmulation', 'workingMonths', 'emulationIneligibleReason')}, ensure_ascii=False) if c == 200 and isinstance(e, dict) else str(e)[:150]))
ev_n = submit("gv_normal", "HOAN_THANH_TOT_NHIEM_VU", ["TITLE_LDTT_CN"])
ev_d = submit("gv_dangvien", "HOAN_THANH_XUAT_SAC_NHIEM_VU", ["TITLE_LDTT_CN", "TITLE_CSTDCS"])
ev_g = submit("giangvien", "HOAN_THANH_TOT_NHIEM_VU", ["TITLE_LDTT_CN"])
ev_c = submit("gv_cntt_01", "HOAN_THANH_TOT_NHIEM_VU", ["TITLE_LDTT_CN"], label=" [no monthly ratings]")
for name, ev in [("gv_normal", ev_n), ("gv_dangvien", ev_d), ("gv_cntt_01", ev_c)]:
    if ev: print(f"     {name}: status={ev.get('status')} titles={ev.get('registeredTitles')} eligible={ev.get('isEligibleForEmulation')}")
step("resubmitting a submitted dossier is refused", call("gv_normal", "POST", "/api/ees/v1/personal-evaluations/draft",
     {"periodId": pid_, "formType": "MAU_01_VIEN_CHUC", "selfRating": "HOAN_THANH_TOT_NHIEM_VU", "strengths": "x"}), want_ok=False)
if ev_g:
    step("faculty head returns giangvien's dossier", call("truongkhoa_cntt", "POST", f"/api/ees/v1/personal-evaluations/{ev_g['id']}/return?reason=%5BTEST%5D%20b%E1%BB%95%20sung"))
    step("lecturer cannot return a dossier", call("gv_normal", "POST", f"/api/ees/v1/personal-evaluations/{ev_g['id']}/return?reason=x"), want_ok=False)
    submit("giangvien", "HOAN_THANH_TOT_NHIEM_VU", ["TITLE_LDTT_CN"], label=" again after return")

# ── GĐ2: party cell review ────────────────────────────────────────────────
step("end stage 1 early", call("superadmin", "POST", f"/api/ees/v1/periods/{pid_}/end-stage-early", {"stage": "STAGE_1_INDIVIDUAL", "action": "END_STAGE"}))
step("late personal submission refused after stage 1", call("gv_cntt_01", "POST", "/api/ees/v1/personal-evaluations/draft",
     {"periodId": pid_, "formType": "MAU_01_VIEN_CHUC", "selfRating": "HOAN_THANH_TOT_NHIEM_VU", "strengths": "x"}), want_ok=False)
review = {"politicalMoralAssessment": "[TEST] tốt", "dutyAssessment": "[TEST] tốt", "leadershipAssessment": "[TEST] tốt",
          "weaknesses": "[TEST] không", "suggestedRating": "HOAN_THANH_XUAT_SAC_NHIEM_VU", "signatureUrl": SIG}
if ev_d: step("party secretary reviews party member", call("bithu_chibo", "POST", "/api/ees/v1/personal-evaluations/party-review", {**review, "evaluationId": ev_d["id"]}))
if ev_n: step("party review of a non-member is refused", call("bithu_chibo", "POST", "/api/ees/v1/personal-evaluations/party-review", {**review, "evaluationId": ev_n["id"]}), want_ok=False)
if ev_d: step("lecturer cannot write a party review", call("gv_normal", "POST", "/api/ees/v1/personal-evaluations/party-review", {**review, "evaluationId": ev_d["id"]}), want_ok=False)

# ── GĐ3: unit meeting, unit evaluation, emulation dossier ─────────────────
step("end stage 2 early", call("superadmin", "POST", f"/api/ees/v1/periods/{pid_}/end-stage-early", {"stage": "STAGE_2_PARTY_REVIEW", "action": "END_STAGE"}))
dept = call("superadmin", "GET", f"/users/by-personal-id/truongkhoa_cntt")[1]
dept_id = dept.get("departmentId") or next((d["id"] for d in (call("superadmin", "GET", "/departments?size=100")[1] or {}).get("content", []) if d.get("departmentCode") == "CNTT"), None)
pre = step("unit precheck summary", call("truongkhoa_cntt", "GET", f"/api/ees/v1/unit-evaluations/precheck-summary?periodId={pid_}&departmentId={dept_id}"))
if pre: print("     precheck:", {k: pre.get(k) for k in ("totalStaff", "submittedStaffCount", "eligibleLdttCount", "cstdcsQuota")})
unit = step("unit submits collective evaluation (Mẫu 07)", call("truongkhoa_cntt", "POST", "/api/ees/v1/unit-evaluations/submit", {
    "periodId": pid_, "departmentId": dept_id, "workReportSummary": "[TEST] báo cáo", "totalSelfScore": 92.0,
    "proposedRating": "HOAN_THANH_XUAT_SAC_NHIEM_VU", "meetingMinutesSummary": "[TEST] biên bản", "meetingDate": iso(today),
    "attendeeCount": 10, "totalStaffCount": 12, "voteRatio": 90.0}))
nom = [{"userId": uid["gv_dangvien"], "nominationType": "INDIVIDUAL", "awardTitle": "TITLE_CSTDCS", "isRecommended": True, "voteCount": 9, "voteTotal": 10, "votePercentage": 90.0}]
for p in ["gv_normal", "giangvien"]:
    nom.append({"userId": uid[p], "nominationType": "INDIVIDUAL", "awardTitle": "TITLE_LDTT_CN", "isRecommended": True, "voteCount": 9, "voteTotal": 10, "votePercentage": 90.0})
dossier = {"periodId": pid_, "departmentId": dept_id, "proposalNumber": "[TEST]-01/TTr", "proposalDate": iso(today), "meetingMinutesNumber": "[TEST]-01/BB",
           "meetingDate": iso(today), "attendeeCount": 10, "absentCount": 2, "nominations": nom, "scannedMinutesUrl": "https://example.invalid/test.pdf"}
step("dossier over the 15% CSTĐCS ceiling without explanation is refused", call("truongkhoa_cntt", "POST", "/api/ees/v1/emulation-dossiers/submit", dossier), want_ok=False)
d = step("dossier with exception explanation is accepted", call("truongkhoa_cntt", "POST", "/api/ees/v1/emulation-dossiers/submit",
         {**dossier, "hasExceptionExplanation": True, "exceptionExplanationText": "[TEST] giải trình đặc cách"}))
step("secretary cannot submit the dossier", call("thuky_cntt", "POST", "/api/ees/v1/emulation-dossiers/submit", dossier), want_ok=False)

# ── GĐ4: school council appraisal ─────────────────────────────────────────
step("end stage 3 early", call("superadmin", "POST", f"/api/ees/v1/periods/{pid_}/end-stage-early", {"stage": "STAGE_3_UNIT_MEETING", "action": "END_STAGE"}))
s = step("council appraisal summary", call("hoidong_truong", "GET", f"/api/ees/v1/council/appraisal-summary?periodId={pid_}"))
if s: print("     summary:", {k: s.get(k) for k in ("totalDepartments", "totalDossiersSubmitted", "totalEligibleLdttAllSchool", "schoolCstdcsCeiling", "totalCstdcsNominatedAllSchool", "isSchoolCeilingExceeded")})
step("faculty head cannot see school appraisal", call("truongkhoa_cntt", "GET", f"/api/ees/v1/council/appraisal-summary?periodId={pid_}"), want_ok=False)
if unit: step("TCHC appraises the unit evaluation", call("hoidong_truong", "POST", f"/api/ees/v1/unit-evaluations/{unit['id']}/appraise?appraisalScore=90&appraisalRating=HOAN_THANH_XUAT_SAC_NHIEM_VU&appraisalComment=TEST"))
if d:
    step("council reviews the dossier (exception accepted)", call("hoidong_truong", "POST", "/api/ees/v1/council/review",
         {"dossierId": d["id"], "reviewStatus": "EXCEPTION_ACCEPTED", "comments": "[TEST] chấp nhận", "isExceptionAccepted": True, "exceptionReason": "[TEST]"}))
    step("TCHC approves the dossier", call("hoidong_truong", "POST", f"/api/ees/v1/emulation-dossiers/{d['id']}/approve?councilNote=TEST"))

# ── GĐ5: decision ─────────────────────────────────────────────────────────
step("chairman issues the decision", call("hoidong_truong", "POST", "/api/ees/v1/council/decision", {"periodId": pid_, "decisionNumber": "[TEST]-01/QĐ",
     "signDate": iso(today), "signerName": "[TEST] Hiệu trưởng", "signerTitle": "Hiệu trưởng", "documentUrl": "https://example.invalid/qd.pdf", "summary": "[TEST] công nhận"}))
dec = step("decision is readable", call("hoidong_truong", "GET", f"/api/ees/v1/council/decision?periodId={pid_}"))
if dec: print("     decision:", {k: dec.get(k) for k in ("status", "decisionNumber", "totalAwarded", "totalCstdcs", "totalLdtt")})
for p in ["gv_dangvien", "gv_normal"]:
    c, e = call(p, "GET", f"/api/ees/v1/personal-evaluations/my-dossier?periodId={pid_}")
    print(f"     final {p}: {c}", (e.get("status"), e.get("finalTitle") or e.get("finalRating")) if c == 200 and isinstance(e, dict) else e)

print(f"\n{sum(results)}/{len(results)} steps as expected")
