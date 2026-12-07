"""Local setup for sheet 5_NopSangKien: Mẫu 1 with Bảng 2 filled from authors (like fe2) + an [E2E] round accepting submissions.
python -I -X utf8 setup.py  -> prints round id"""
import json, sys, hashlib, requests
sys.path.insert(0, __import__("os").path.dirname(__file__))
from api import BE, token, call, day

MAU1, MAU2 = "11305f93-0756-44a0-b3fd-5045954d32a6", "d7123864-5b49-43d6-8362-1d0a61356c20"
ROUND = "[E2E] Đợt sáng kiến kiểm thử UI"
ADMIN = "admin"


def latest(tid):
    return call(ADMIN, "GET", f"/api/form-templates/{tid}/marker-versions")["result"][-1]


def authors_version():
    """Mẫu 1 v2: Bảng 2 = one row per author (STT + họ tên tự điền, các cột còn lại người nộp nhập, bắt buộc)."""
    v = latest(MAU1)
    if v.get("versionNumber", 1) >= 2:
        return v
    vid = v.get("id") or v.get("versionId")
    h = {"Authorization": "Bearer " + token(ADMIN)}
    compiled = requests.get(f"{BE}/api/form-templates/{MAU1}/marker-versions/{vid}/compiled", headers=h).content
    original = requests.get(f"{BE}/api/form-templates/{MAU1}/marker-versions/{vid}/original", headers=h).content
    detail = call(ADMIN, "GET", f"/api/form-templates/{MAU1}")["result"]
    fields = detail.get("currentVersion", {}).get("fieldsV2Json") or detail.get("version", {}).get("fieldsV2Json")
    if not fields:
        import subprocess
        fields = json.loads(subprocess.check_output(["docker", "exec", "kltn-postgres", "psql", "-U", "kltn", "-d", "kltn", "-Atc",
            f"select fields_v2_json from template_version where template_version_id='{vid}'"]).decode("utf-8"))
    for f in fields:
        if f["name"] == "bang_2":
            f["source"] = {"kind": "authors"}
            for c in f["columns"]:
                if c["name"] == "so_tt": c["source"] = {"kind": "author", "key": "sequence"}
                elif c["name"] == "ho_va_ten": c["source"] = {"kind": "author", "key": "fullName"}
                else: c["required"] = True
    meta = {"name": detail.get("name"), "templateType": "MAU_1", "engineVersion": "v3", "schemaVersion": 2, "fields": fields,
            "targetAudience": detail.get("targetAudience"), "originalSha256": hashlib.sha256(original).hexdigest()}
    r = requests.post(f"{BE}/api/form-templates/{MAU1}/marker-versions", headers=h, files={
        "metadata": ("metadata.json", json.dumps(meta, ensure_ascii=False).encode(), "application/json"),
        "original": ("original.docx", original, "application/vnd.openxmlformats-officedocument.wordprocessingml.document"),
        "compiled": ("compiled.docx", compiled, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")})
    print("Mẫu 1 new version:", r.status_code, r.text[:300])
    r.raise_for_status()
    return latest(MAU1)


def round_id():
    rows = call(ADMIN, "GET", "/api/innovation-rounds?size=100")["result"]["content"]
    return next((r["id"] for r in rows if r["name"] == ROUND), None)


def create_round(name=ROUND, year="2027-2028"):
    ph = lambda o, n, t, s, e, lvl, dl=False: {"name": n, "phaseTypeEnum": t, "startDate": day(s), "endDate": day(e),
                                               "reviewCouncilLevel": lvl, "phaseOrer": o, "isDeadline": dl, "allowLateSubmission": False}
    r = call(ADMIN, "POST", "/api/innovation-rounds", {"name": name, "academicYear": year, "startDate": day(1), "endDate": day(40),
        "innovationPhaseRequests": [ph(1, "Nộp hồ sơ", "SUBMISSION", 1, 10, "KHOA", True), ph(2, "Khoa chấm", "SCORING", 11, 20, "KHOA"),
                                    ph(3, "Trường chấm", "SCORING", 21, 30, "TRUONG"), ph(4, "Công bố", "ANNOUNCEMENT", 31, 40, "TRUONG")]})["result"]
    rid = r["innovationRound"]["id"]
    for lib in (MAU1, MAU2):
        t = call(ADMIN, "POST", f"/api/form-templates/{lib}/clone-to-round/{rid}")["result"]
        call(ADMIN, "POST", f"/api/form-templates/{t['id']}/activate")
    print(call(ADMIN, "POST", f"/api/test-tools/innovation-rounds/{rid}/jump?phaseOrder=1").get("message"))
    return rid


if __name__ == "__main__":
    print("Mẫu 1 version", authors_version().get("versionNumber"))
    rid = round_id() or create_round()
    print("round", rid, call(ADMIN, "GET", f"/api/innovation-rounds/{rid}/operation-window")["result"])
