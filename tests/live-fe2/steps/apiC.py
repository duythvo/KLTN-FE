import sys, json; sys.path.insert(0, "."); sys.stdout.reconfigure(encoding="utf-8")
from api import *
rounds = req('/api/innovation-rounds?page=0&size=20', who='qlkh.test')['result']['content']
r1 = rounds[0]; print("Đợt 1:", r1['id'], r1['innovationRoundStatus'])
def body(name, start, end, phases, year="2026-2027"):
    return {"name": name, "academicYear": year, "startDate": start, "endDate": end,
            "innovationDecisionRequest": {"sourceDecisionId": "14200000-0000-4000-8000-000000000001"},
            "innovationPhaseRequests": [{"name": n, "phaseTypeEnum": t, "reviewCouncilLevel": l, "startDate": s, "endDate": e, "phaseOrer": i + 1,
                                          "isDeadline": t == "SUBMISSION", "allowLateSubmission": False} for i, (n, t, l, s, e) in enumerate(phases)]}
P = [("Nộp hồ sơ", "SUBMISSION", None, "2026-12-14", "2026-12-20"), ("Chấm Khoa", "SCORING", "KHOA", "2026-12-21", "2026-12-27"),
     ("Chấm Trường", "SCORING", "TRUONG", "2026-12-28", "2027-01-03"), ("Công bố", "ANNOUNCEMENT", None, "2027-01-04", "2027-01-10")]
r = req('/api/innovation-rounds', body("Đợt 1 - Năm học 2026-2027", "2026-12-14", "2027-01-10", P), who='qlkh.test'); print("C7 trùng tên:", msg(r))
r = req('/api/innovation-rounds', body("x", "2027-01-10", "2026-12-14", P), who='qlkh.test'); print("C1 kết thúc trước bắt đầu (API):", msg(r))
P2 = [P[0], P[1], P[2], P[3], ("Nộp bổ sung", "SUBMISSION", None, "2027-01-05", "2027-01-06")]
r = req('/api/innovation-rounds', body("x2", "2026-12-14", "2027-01-10", [P[0], ("Nộp 2", "SUBMISSION", None, "2026-12-21", "2026-12-22")] + [(a,b,c,"2026-12-23","2026-12-27") if b=="SCORING" and c=="KHOA" else (a,b,c,d,e) for a,b,c,d,e in P[1:]]), who='qlkh.test')
P3 = [P[0], P[1], P[2], P[3]]
P3 = [(n,t,l,s,e) for n,t,l,s,e in P]; P3[1] = ("Chấm Khoa", "SCORING", "KHOA", "2026-12-21", "2026-12-27")
b = body("x3", "2026-12-14", "2027-01-10", P3); b["innovationPhaseRequests"][1]["isDeadline"] = True
r = req('/api/innovation-rounds', b, who='qlkh.test'); print("C5' hạn chót ở giai đoạn Chấm:", msg(r))
b = body("[Kiểm thử] Đợt ca lỗi", "2026-12-14", "2027-01-10", P)
r = req('/api/innovation-rounds', b, who='qlkh.test'); print("C8 khác tên, trùng thời gian:", msg(r))
tid = r['result']['innovationRound']['id'] if ok(r) else None; print("  id", tid)
if tid:
    r = req(f'/api/innovation-rounds/{tid}/activate', {}, who='qlkh.test', method='PUT'); print("C9 kích hoạt khi chưa có Mẫu 1/2:", msg(r))
    if r.get('http') == 405: r = req(f'/api/innovation-rounds/{tid}/activate', {}, who='qlkh.test'); print("   (POST)", msg(r))
r = req('/api/innovation-rounds/' + r1['id'], who='gv1.cntt.test'); print("K-GV xem chi tiết đợt:", msg(r))
r = req('/api/innovation-rounds', body("GV tạo đợt", "2026-12-14", "2027-01-10", P), who='gv1.cntt.test'); print("K1 GV tạo đợt:", msg(r))
