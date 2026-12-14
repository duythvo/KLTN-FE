import sys, json; sys.path.insert(0, "."); sys.stdout.reconfigure(encoding="utf-8")
from api import *
R1 = "2c8df85f-45eb-40bb-8ddb-5765111c3b6b"
for who, dept, code, chair in [("qtk.ck.test", "fd52e60c-a07d-4b8f-b9f3-7fd4bbfe2228", "Cơ khí", "qtk.ck.test"), ("qtk.ddt.test", "c7e73ebc-f29c-48e4-93ba-eb2dd9789804", "Điện – Điện tử", "qtk.ddt.test")]:
    p = req("/api/councils/plan", {"level": "KHOA", "roundId": R1, "departmentId": dept}, who=who)
    if not ok(p): print("plan lỗi", msg(p)); continue
    p = p["result"]; cand = {c["userId"]: c for c in p["candidates"]}
    ids = [c["userId"] for c in p["candidates"]]  # cả khoa: 5 người
    p = req("/api/councils/plan", {"level": "KHOA", "roundId": R1, "departmentId": dept, "userIds": ids, "councilCount": 1}, who=who)["result"]
    c = p["councils"][0]
    chair_id = [u for u in ids if cand[u].get("personalId") == chair or (cand[u]["fullName"].startswith("PGS") or cand[u]["fullName"].startswith("TS. Huỳnh"))][0]
    members = []
    sec = [m["userId"] for m in c["members"] if m["userId"] != chair_id and cand[m["userId"]]["authored"] == 0][:1] or [m["userId"] for m in c["members"] if m["userId"] != chair_id][:1]
    for m in c["members"]:
        role = "CHU_TICH" if m["userId"] == chair_id else "THU_KY" if m["userId"] == sec[0] else "UY_VIEN"
        members.append({"userId": m["userId"], "role": role})
    b = req("/api/councils/batch", {"level": "KHOA", "roundId": R1, "departmentId": dept,
            "councils": [{"name": f"Hội đồng sáng kiến cấp Khoa {code} – Đợt 1 năm học 2026-2027", "members": members, "innovationIds": [i["innovationId"] for i in c["innovations"]]}]}, who=who)
    print(code, msg(b), "| thành viên:", [(cand[m["userId"]]["fullName"], m["role"]) for m in members], "| bài:", [i["innovationName"][:30] for i in c["innovations"]], "| cảnh báo:", p["warnings"][:2])
