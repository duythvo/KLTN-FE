"""Chạy nốt trên Đợt 3 đã tạo (sau khi fe2 có V2_95): ký Mẫu 2, lập Mẫu 3, kiểm lịch sử."""
import json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
import run_fe2 as R

log = json.load(open(os.path.join(os.path.dirname(__file__), "results_fe2.json"), encoding="utf-8"))
rid, inn = log["roundId"], log["innovations"]
dept = R.user(R.TK).get("departmentId")
pend = R.call(R.TK, "GET", f"/api/unit-signatures?signed=false&roundId={rid}&size=100")["result"]["content"]
r = R.call(R.TK, "POST", "/api/unit-signatures/sign", {"documentIds": [p["documentId"] for p in pend], "signature": R.PNG}, ok=False)
R.check("9. QTV khoa chọn tất cả, ký Mẫu 2 (5 bài Khoa duyệt của CNTT)", len(pend) == 5 and r["_status"] < 400, f"{len(pend)} văn bản, {r.get('result') or r.get('message')}")
approved = [inn[k] for k in ("gv1", "gv3", "gv4", "gv6", "gv7")]
tid3 = R.call(R.TK, "POST", f"/api/unit-minutes/template?roundId={rid}")["result"]
v3 = R.latest_version(tid3)
res = R.call(R.TK, "POST", f"/api/form-templates/{tid3}/resolve", {"versionId": v3["id"], "values": {}, "context": {"roundId": rid, "departmentId": dept, "innovationIds": approved}})["result"]
vals = dict(res["values"])
for f in v3.get("fieldsV2Json") or []:
    v = vals.get(f["name"])
    if f["type"] in ("text", "textarea") and isinstance(v, (int, float)): vals[f["name"]] = str(v)
    elif v in (None, "", []) and f["type"] in ("text", "textarea"): vals[f["name"]] = f.get("placeholder") or "Thống nhất đề nghị Hội đồng Trường xem xét."
    elif v in (None, "") and f["type"] == "date": vals[f["name"]] = R.d(0)
    elif v in (None, "") and f["type"] == "signature": vals[f["name"]] = R.PNG
g = R.call(R.TK, "POST", f"/api/form-templates/{tid3}/marker-generate", {"versionId": v3["id"], "values": vals, "missingPolicy": "blank", "context": res["context"]}, ok=False)
R.check("10. lập Mẫu 3 (biên bản họp đơn vị) cho 5 bài Khoa duyệt", g["_status"] < 400, g.get("message") or "đã tạo")
h = [e["label"] for e in R.call("gv7.cntt.test", "GET", f"/api/innovations/{inn['gv7']}/history")["result"]]
sig = R.call("gv7.cntt.test", "GET", f"/api/unit-signatures/innovation/{inn['gv7']}")["result"]
order = ["Nộp sáng kiến", "Xếp vào Hội đồng Khoa", "Hội đồng Khoa thông qua", "Xếp vào Hội đồng Trường", "Hội đồng Trường thông qua", "Được công nhận"]
R.check("13. lịch sử bài nộp trễ đúng thứ tự tới công nhận, có lần ký đơn vị", h == order and len(sig) == 1, " → ".join(h))
