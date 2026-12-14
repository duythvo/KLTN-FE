"""Chấm hàng loạt qua API: python -I steps/bulk_score.py <councilId> <json {tên bài: [điểm mục tiêu từng thành viên theo thứ tự]}> [bỏ qua personalId,...]"""
import sys, json, itertools; sys.path.insert(0, "."); sys.stdout.reconfigure(encoding="utf-8")
from api import *
cid = sys.argv[1]; plan = json.loads(open(sys.argv[2], encoding="utf-8").read()) if sys.argv[2].endswith(".json") else json.loads(sys.argv[2])
skip = set(sys.argv[3].split(",")) if len(sys.argv) > 3 else set()
council = req(f"/api/councils/{cid}", who="qlkh.test")["result"]
members = [m for m in council["members"] if m["personalId"] not in skip]
inns = req(f"/api/councils/{cid}/innovations?page=0&size=50", who="qlkh.test")["result"]["content"]
NOTES = {True: ("Giải pháp có tính mới, đã áp dụng thực tế, số liệu minh chứng rõ.", "Nên bổ sung đánh giá dài hạn.", "Đề nghị nhân rộng."),
         False: ("Ý tưởng phù hợp nhu cầu đơn vị.", "Chưa có số liệu minh chứng hiệu quả; phạm vi áp dụng hẹp.", "Cần hoàn thiện thêm trước khi đề nghị công nhận.")}
for inn in inns:
    iid = inn["innovationId"] if "innovationId" in inn else inn["id"]; name = inn.get("innovationName") or inn.get("name")
    targets = next((v for k, v in plan.items() if k in name), None)
    if targets is None: continue
    for m, target in zip(members, itertools.cycle(targets)):
        ctx = req(f"/api/councils/{cid}/innovations/{iid}/scoring-context", who=m["personalId"])
        if not ok(ctx): print("  ctx lỗi", m["personalId"], msg(ctx)); continue
        ctx = ctx["result"]
        if not ctx["canScore"] or ctx["ownScore"]: print("  bỏ", m["personalId"], name[:30], ctx.get("blockedReason") or "đã chấm"); continue
        f = target / 100.0; crit = []; total = 0
        for c in ctx["criteria"]:
            subs = sorted(c.get("subCriteria") or [], key=lambda s: s["maxScore"])
            if (c.get("scoringMode") or "SUM") == "LEVEL" and subs:
                pick = min(subs, key=lambda s: abs(s["maxScore"] - c["maxScore"] * f)); crit.append({"id": c["id"], "selectedLevelId": pick["id"]}); total += pick["maxScore"]
            elif subs:
                sc = [{"id": s["id"], "score": int(round(s["maxScore"] * f))} for s in subs]; crit.append({"id": c["id"], "subCriteriaScores": sc}); total += sum(x["score"] for x in sc)
            else:
                v = int(round(c["maxScore"] * f)); crit.append({"id": c["id"], "score": v}); total += v
        good = total >= (ctx.get("passingScore") or 80)
        st, wk, rc = NOTES[good]
        body = {"actualScore": total, "scoreLevel": "DAT" if good else "KHONG_DAT",
                "content": {"decision": "THONG_QUA" if good else "KHONG_THONG_QUA", "strengths": st, "weaknesses": wk, "recommendations": rc, "hasViolation": False, "violation": None,
                            "criteriaScores": crit}}
        r = req(f"/api/councils/{cid}/innovations/{iid}/scores", body, who=m["personalId"])
        print(f"  {m['personalId']:<18} {name[:40]:<40} {total:>4} {msg(r) if not ok(r) else 'OK'}")
