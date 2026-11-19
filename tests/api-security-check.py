"""API checks for authorization fixes. Read-only except one reset attempt that must be refused.
Run: python -I tests/api-security-check.py <evaluationIdOfGvNormal> <periodId>"""
import json, sys, urllib.request, urllib.error
sys.stdout.reconfigure(encoding="utf-8")
BE = "http://localhost:8080"
EVAL_ID, PERIOD_ID = sys.argv[1], sys.argv[2]

def token(pid, pw):
    req = urllib.request.Request(BE + "/auth/token", data=json.dumps({"personalId": pid, "password": pw}).encode(),
                                 headers={"Content-Type": "application/json"})
    return json.loads(urllib.request.urlopen(req, timeout=30).read())["result"]["token"]

def status(method, path, tok):
    req = urllib.request.Request(BE + path, method=method, data=b"{}" if method == "POST" else None,
                                 headers={"Content-Type": "application/json", "Authorization": "Bearer " + tok})
    try:
        return urllib.request.urlopen(req, timeout=30).status
    except urllib.error.HTTPError as e:
        return e.code

gv = token("giangvien", "password123")
own = token("gv_normal", "Password123!")
council = token("hoidong_truong", "Password123!")
CASES = [
    ("lecturer reads another's dossier", status("GET", f"/api/ees/v1/personal-evaluations/{EVAL_ID}", gv), 403),
    ("owner reads own dossier", status("GET", f"/api/ees/v1/personal-evaluations/{EVAL_ID}", own), 200),
    ("council reads dossier", status("GET", f"/api/ees/v1/personal-evaluations/{EVAL_ID}", council), 200),
    ("lecturer resets another's dossier", status("POST", f"/api/ees/v1/dev/reset-my-evaluation?personalId=gv_normal&periodId={PERIOD_ID}", gv), 403),
    ("lecturer lists all monthly ratings", status("GET", f"/api/ees/v1/monthly-ratings?periodId={PERIOD_ID}", gv), 403),
    ("lecturer reads award candidates", status("GET", "/api/ees/v1/advanced-awards/candidates", gv), 403),
    ("council reads award candidates", status("GET", "/api/ees/v1/advanced-awards/candidates", council), 200),
]
fails = 0
for name, got, want in CASES:
    ok = got == want; fails += not ok
    print(("PASS " if ok else "FAIL ") + f"{name}: got {got}, want {want}")
print(f"{len(CASES) - fails}/{len(CASES)} passed"); sys.exit(1 if fails else 0)
