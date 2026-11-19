"""Innovation flow on an isolated [TEST] round, stage by stage (writes to the dev DB).
  python -I tests/e2e-innovation-flow.py setup      -> round [TEST] accepting submissions today (Mẫu 1/2 attached + active)
  python -I tests/e2e-innovation-flow.py khoa       -> shift time into the faculty scoring phase, create + fill the faculty council
  python -I tests/e2e-innovation-flow.py truong     -> shift into the school phase (after the faculty council is completed)
  python -I tests/e2e-innovation-flow.py publish    -> shift into the announcement phase
  python -I tests/e2e-innovation-flow.py status     -> print round window, innovations and councils
  python -I tests/e2e-innovation-flow.py cleanup    -> disable the [TEST] round
Time travel = moving the round's and phases' dates back N days in the DB (like DemoWorkflowController)."""
import json, os, re, sys, urllib.request, urllib.error, datetime as dt
import psycopg2
sys.stdout.reconfigure(encoding="utf-8")
BE = "http://localhost:8080"
NAME = "[TEST] Đợt kiểm thử luồng sáng kiến"
PW = {"superadmin": "password123", "giangvien": "password123", "01004001": "password123", "tv_hoidong": "password123", "qtv_qlkh": "password123", "qtv_khoa": "password123"}

def token(pid):
    req = urllib.request.Request(BE + "/auth/token", data=json.dumps({"personalId": pid, "password": PW.get(pid, "Password123!")}).encode(),
                                 headers={"Content-Type": "application/json"})
    return json.loads(urllib.request.urlopen(req, timeout=60).read())["result"]["token"]

def call(tok, method, path, body=None, ok=True):
    req = urllib.request.Request(BE + path, method=method, data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Content-Type": "application/json", "Authorization": "Bearer " + tok})
    try:
        return json.loads(urllib.request.urlopen(req, timeout=60).read() or b"{}")
    except urllib.error.HTTPError as e:
        msg = e.read().decode("utf-8", "replace")[:500]
        if ok: print("HTTP", e.code, method, path, msg); sys.exit(1)
        return {"error": e.code, "body": msg}

def db():
    y = open(r"D:\KLTN\KLTN-BE\src\main\resources\application-dev.yaml", encoding="utf-8").read().split("datasource:")[1]
    url = re.search(r"url:\s*jdbc:postgresql://([^/]+)/([^?\s]+)", y)
    pw = os.environ.get("DB_PASSWORD") or re.search(r"password:\s*\$\{DB_PASSWORD:([^}]*)\}", y).group(1)
    return psycopg2.connect(host=url.group(1), dbname=url.group(2), user=re.search(r"username:\s*(\S+)", y).group(1), password=pw, sslmode="require")

def test_round(admin):
    return next((r for r in call(admin, "GET", "/api/innovation-rounds?size=100")["result"]["content"] if r["name"] == NAME), None)

def shift(round_id, days):
    """Moves the whole schedule `days` earlier, i.e. time advances by `days`."""
    with db() as c, c.cursor() as cur:
        cur.execute("UPDATE innovation_rounds SET start_date=start_date-%s*interval '1 day', end_date=end_date-%s*interval '1 day' WHERE id=%s", (days, days, round_id))
        cur.execute('UPDATE "innovation-phase" SET start_date=start_date-%s*interval \'1 day\', end_date=end_date-%s*interval \'1 day\' WHERE innovation_round_id=%s', (days, days, round_id))
        cur.execute("UPDATE councils SET start_date=start_date-%s*interval '1 day', end_date=end_date-%s*interval '1 day', finish_at=finish_at-%s*interval '1 day' WHERE round_id=%s", (days, days, days, round_id))
    print(f"time +{days} day(s)")

def window(admin, rid):
    return call(admin, "GET", f"/api/innovation-rounds/{rid}/operation-window")["result"]

def day(offset):  # calendar day at UTC midnight, like the UI sends
    return (dt.date.today() + dt.timedelta(days=offset)).isoformat() + "T00:00:00.000Z"

def setup(admin):
    if test_round(admin): print("round exists"); return
    # starts tomorrow so it is created as DRAFT (templates can only be attached to a draft), then shifted to today
    ph = lambda o, n, t, s, e, lvl, dl=False: {"name": n, "phaseTypeEnum": t, "startDate": day(s), "endDate": day(e),
                                               "reviewCouncilLevel": lvl, "phaseOrer": o, "isDeadline": dl, "allowLateSubmission": False}
    r = call(admin, "POST", "/api/innovation-rounds", {"name": NAME, "acedamicYear": "2098-2099", "startDate": day(1), "endDate": day(8),
        "innovationPhaseRequests": [ph(1, "Nộp hồ sơ", "SUBMISSION", 1, 2, "KHOA", True), ph(2, "Khoa chấm", "SCORING", 3, 4, "KHOA"),
                                    ph(3, "Trường chấm", "SCORING", 5, 6, "TRUONG"), ph(4, "Công bố", "ANNOUNCEMENT", 7, 8, "TRUONG")]})["result"]
    rid = r["innovationRound"]["id"]
    for lib in ["54a088e1-b483-4fa6-8526-cdd7d0d45f6b", "e6d4ceed-0931-427d-9455-4b5b03bad552"]:
        t = call(admin, "POST", f"/api/form-templates/{lib}/clone-to-round/{rid}")["result"]
        call(admin, "POST", f"/api/form-templates/{t['id']}/activate")
    call(admin, "PATCH", f"/api/innovation-rounds/{rid}/activate")
    shift(rid, 1)
    print("round", rid, window(admin, rid))

def user_id(admin, pid):
    return call(admin, "GET", f"/users/by-personal-id/{pid}")["result"]

def khoa(admin):
    rid = test_round(admin)["id"]
    shift(rid, 2)  # submission over, faculty scoring today
    print("window", window(admin, rid))
    head = token("truongkhoa_cntt")
    dept = user_id(admin, "truongkhoa_cntt")["departmentId"] if "departmentId" in user_id(admin, "truongkhoa_cntt") else None
    members = [{"userId": user_id(admin, p)["id"], "role": r} for p, r in [("tv_hoidong", "CHU_TICH"), ("thuky_cntt", "THU_KY"), ("01004001", "UY_VIEN")]]
    c = call(head, "POST", "/api/councils/department", {"name": "[TEST] Hội đồng Khoa CNTT", "level": "KHOA", "roundId": rid,
             "departmentId": dept, "members": members, "startDate": day(0), "endDate": day(1)}, ok=False)
    print("create council:", c if "error" in c else c["result"]["id"])
    if "error" in c: return
    cid = c["result"]["id"]
    innov = [i for i in call(head, "GET", f"/api/innovations/department?roundId={rid}&size=50")["result"]["content"]]
    print("faculty sees innovations:", [(i["innovationName"], i["status"]) for i in innov])
    a = call(head, "POST", f"/api/councils/{cid}/innovations/assign", {"innovationIds": [i["id"] for i in innov]}, ok=False)
    print("assign:", a.get("error") or "ok", a.get("body", "")[:200])

def status(admin):
    r = test_round(admin)
    if not r: print("no test round"); return
    print("round", r["id"], r["innovationRoundStatus"], window(admin, r["id"]))
    for i in call(admin, "GET", f"/api/innovations/all?roundId={r['id']}&size=50")["result"]["content"]:
        print("  innovation", i["innovationName"], i["status"])
    for c in call(admin, "GET", f"/api/councils?roundId={r['id']}&size=50")["result"]["content"]:
        print("  council", c["name"], c.get("status"), c.get("reviewCouncilLevelEnum") or c.get("level"))

if __name__ == "__main__":
    admin = token("superadmin")
    stage = sys.argv[1]
    {"setup": setup, "khoa": khoa, "status": status,
     "truong": lambda a: (shift(test_round(a)["id"], 2), print(window(a, test_round(a)["id"]))),
     "publish": lambda a: (shift(test_round(a)["id"], 2), print(window(a, test_round(a)["id"]))),
     "cleanup": lambda a: print(call(a, "PUT", f"/api/innovation-rounds/{test_round(a)['id']}", {"name": NAME, "innovationRoundStatus": "DISABLED"}, ok=False)),
     }[stage](admin)
