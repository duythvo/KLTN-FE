"""fe2: kiểm tra gọn + để lại dữ liệu demo "Đợt 3 - Năm học 2026-2027" (đi trọn tới công nhận).
LIVE_TEST_PASSWORD=... python -I -X utf8 run_fe2.py
"""
import datetime as dt, json, os, sys, time
import requests

sys.stdout.reconfigure(encoding="utf-8")
BE = "https://api.rushcord.click"
PW = os.environ["LIVE_TEST_PASSWORD"]
UA = {"User-Agent": "curl/8.0"}
ADMIN, QLKH, TK = "admin", "qlkh.test", "tk.cntt.test"
VALUES = json.load(open(os.path.join(os.path.dirname(__file__), "..", "live-fe2", "data", "form-template-values.json"), encoding="utf-8")) \
    if os.path.exists(os.path.join(os.path.dirname(__file__), "..", "live-fe2", "data", "form-template-values.json")) else None
_tok, RESULTS, LOG = {}, [], {}


def token(pid):
    if pid not in _tok:
        r = requests.post(BE + "/auth/token", json={"personalId": pid, "password": PW}, headers=UA, timeout=60); r.raise_for_status()
        _tok[pid] = r.json()["result"]["token"]
    return _tok[pid]


def call(pid, method, path, body=None, ok=True, **kw):
    for attempt in range(3):
        try:
            r = requests.request(method, BE + path, json=body, headers={**UA, "Authorization": "Bearer " + token(pid)}, timeout=180, **kw); break
        except requests.RequestException:
            if attempt == 2: raise
            time.sleep(3)
    try: data = r.json()
    except Exception: data = {"raw": r.text[:300]}
    if ok and r.status_code >= 400: raise RuntimeError(f"HTTP {r.status_code} {method} {path}: {json.dumps(data, ensure_ascii=False)[:400]}")
    data["_status"] = r.status_code
    return data


def check(case, cond, detail=""):
    RESULTS.append((case, bool(cond), str(detail))); print(("✓" if cond else "✗"), case, "—", str(detail)[:150])


def day(o): return (dt.date.today() + dt.timedelta(days=o)).isoformat() + "T00:00:00.000Z"
def d(o): return (dt.date.today() + dt.timedelta(days=o)).isoformat()
def user(pid): return call(ADMIN, "GET", f"/users/by-personal-id/{pid}", ok=False).get("result") or {}
def jump(rid, phase): return call(ADMIN, "POST", f"/api/test-tools/innovation-rounds/{rid}/jump?phaseOrder={phase}")["message"]
def status(iid): return call(ADMIN, "GET", f"/api/innovations/{iid}")["result"]
def placed(cid): return [x.get("innovationId") or x.get("id") for x in (call(ADMIN, "GET", f"/api/councils/{cid}/innovations?size=100")["result"] or {}).get("content", [])] \
    if isinstance(call(ADMIN, "GET", f"/api/councils/{cid}/innovations?size=100")["result"], dict) else \
    [x.get("innovationId") or x.get("id") for x in call(ADMIN, "GET", f"/api/councils/{cid}/innovations?size=100")["result"]]


def latest_version(tid):
    return call(ADMIN, "GET", f"/api/form-templates/{tid}/marker-versions")["result"][-1]


def round_templates(rid):
    return {t["templateType"]: t["id"] for t in call(ADMIN, "GET", "/api/form-templates/all")["result"] if t.get("innovationRoundId") == rid}


PNG = VALUES["MAU_1"]["values"]["chu_ky_tac_gia"]


def innovation(pid, rid, name, field, score=True, submit=True):
    iid = call(pid, "POST", "/api/innovations", {"innovationRoundId": rid, "innovationName": name, "isScore": score, "action": "DRAFT", "coInnovations": []})["result"]["id"]
    me = call(pid, "GET", "/users/my-info")["result"]
    for f, tid in sorted(round_templates(rid).items()):
        if f not in ("MAU_1", "MAU_2"): continue
        v = latest_version(tid)
        ctx = {"innovationId": iid, "roundId": rid}
        res = call(pid, "POST", f"/api/form-templates/{tid}/resolve", {"versionId": v["id"], "values": {}, "context": ctx})["result"]
        data = dict(VALUES[f]["values"]); data.update({k: x for k, x in res["values"].items() if x not in (None, "", [])})
        data.update({"ten_sang_kien": name, "khoa_vien": me.get("departmentName") or "", "ho_ten_tac_gia": me.get("fullName") or "", "chu_ky_tac_gia": PNG})
        if f == "MAU_1" and isinstance(data.get("tac_gia"), list):
            sample = VALUES["MAU_1"]["values"]["tac_gia"][0]
            for row in data["tac_gia"]:
                for k, x in sample.items(): row.setdefault(k, x)
                row["noi_cong_tac"] = me.get("departmentName") or row.get("noi_cong_tac")
        if f == "MAU_2":
            data["linh_vuc_ap_dung"] = VALUES["MAU_2"]["values"].get("linh_vuc_ap_dung", field)
            data["chu_ky_don_vi"] = PNG  # ô ký đơn vị: tác giả gửi lên cũng phải bị bỏ
        call(pid, "POST", "/api/documents/generate", {"innovationId": iid, "formTemplateId": tid, "templateVersionId": v["id"], "formData": data, "context": res["context"], "draft": False})
    if submit: call(pid, "POST", f"/api/innovations/{iid}/submit")
    return iid


def score(pid, cid, iid, pct):
    ctx = call(pid, "GET", f"/api/councils/{cid}/innovations/{iid}/scoring-context")["result"]
    if not ctx.get("canScore"): return {"_status": 400, "message": ctx.get("blockedReason")}
    crit, total = [], 0
    for c in ctx["criteria"]:
        subs = c.get("subCriteria") or []
        if c.get("scoringMode") == "LEVEL" and subs:
            lv = min(subs, key=lambda s: abs((s["maxScore"] or 0) - c["maxScore"] * pct)); crit.append({"id": c["id"], "selectedLevelId": lv["id"]}); total += lv["maxScore"] or 0
        elif subs:
            ss = [{"id": s["id"], "score": round((s["maxScore"] or 0) * pct)} for s in subs]; crit.append({"id": c["id"], "subCriteriaScores": ss}); total += sum(s["score"] for s in ss)
        else:
            v = round((c["maxScore"] or 0) * pct); crit.append({"id": c["id"], "score": v}); total += v
    ok = total >= ctx.get("passingScore", 80)
    body = {"actualScore": total, "scoreLevel": "DAT" if ok else "KHONG_DAT", "content": {"criteriaScores": crit,
            "strengths": "Giải pháp rõ ràng, áp dụng được ngay." if ok else "Ý tưởng có giá trị.",
            "weaknesses": "Cần số liệu đánh giá dài hạn." if ok else "Chưa chứng minh được hiệu quả thực tế.",
            "recommendations": "Nhân rộng cho các đơn vị khác." if ok else "Bổ sung số liệu áp dụng.",
            "hasViolation": False, "violation": None, "decision": "THONG_QUA" if ok else "KHONG_THONG_QUA",
            "evaluatedAt": dt.datetime.now(dt.timezone.utc).isoformat()}}
    return call(pid, "POST", f"/api/councils/{cid}/innovations/{iid}/scores", body, ok=False)


def council(level, by, name, rid, dept, members):
    body = {"name": name, "level": level, "roundId": rid, "startDate": day(0), "endDate": day(7),
            "members": [{"userId": user(p)["id"], "role": role} for p, role in members]}
    if dept: body["departmentId"] = dept
    r = call(by, "POST", "/api/councils/department" if level == "KHOA" else "/api/councils/university", body, ok=False)
    return (r.get("result") or {}).get("id"), r


def score_all(cid, members, pct):
    bad = []
    for m in members:
        for iid in placed(cid):
            if iid not in pct: continue
            r = score(m, cid, iid, pct[iid])
            if r["_status"] >= 400 and "đã chấm" not in str(r.get("message", "")).lower(): bad.append(f"{m}: {r.get('message')}")
    return bad


def main():
    # ── Đợt demo ──────────────────────────────────────────────────────────────
    lib = {t["templateType"]: t["id"] for t in call(ADMIN, "GET", "/api/form-templates/all")["result"] if not t.get("innovationRoundId")}
    ph = lambda o, n, t, s, e, lvl: {"name": n, "phaseTypeEnum": t, "startDate": day(s), "endDate": day(e), "reviewCouncilLevel": lvl if t == "SCORING" else None,
                                     "phaseOrer": o, "isDeadline": False, "allowLateSubmission": False}
    name = "Đợt 3 - Năm học 2026-2027"
    r = call(ADMIN, "POST", "/api/innovation-rounds", {"name": name, "academicYear": "2026-2027", "description": "Đợt demo: gia hạn khoa, ký Mẫu 2, công bố.",
        "startDate": day(1), "endDate": day(32), "innovationPhaseRequests": [
            ph(1, "Tiếp nhận hồ sơ sáng kiến", "SUBMISSION", 1, 8, None), ph(2, "Chấm điểm sáng kiến cấp Khoa", "SCORING", 9, 16, "KHOA"),
            ph(3, "Chấm điểm sáng kiến cấp Trường", "SCORING", 17, 24, "TRUONG"), ph(4, "Công bố kết quả", "ANNOUNCEMENT", 25, 32, None)]}, ok=False)
    if r["_status"] >= 400:  # cần quyết định & thang điểm: lấy quyết định đang dùng gần nhất
        rules = call(ADMIN, "GET", "/api/scoring-rule-sets?size=20", ok=False).get("result") or {}
        raise RuntimeError(f"Tạo đợt lỗi: {r.get('message')} | {str(rules)[:200]}")
    rid = r["result"]["innovationRound"]["id"]; LOG["roundId"] = rid
    for t in ("MAU_1", "MAU_2"):
        c = call(ADMIN, "POST", f"/api/form-templates/{lib[t]}/clone-to-round/{rid}")["result"]; call(ADMIN, "POST", f"/api/form-templates/{c['id']}/activate")
    jump(rid, 1)
    f2 = latest_version(round_templates(rid)["MAU_2"])
    unit = [f for f in (f2.get("fieldsV2Json") or []) if f["name"] == "chu_ky_don_vi"]
    check("1. Mẫu 2 của đợt: ô ký đơn vị đã đánh dấu cho trưởng đơn vị (V2_95)", unit and unit[0].get("fillStep") == 2, unit[0].get("signer") if unit else "không có ô")

    # ── Nộp (nhiều khoa) ─────────────────────────────────────────────────────
    titles = {1: "Hệ thống điểm danh sinh viên bằng mã QR tích hợp LMS", 2: "Ứng dụng nhắc lịch thi và lịch học cho sinh viên",
              3: "Công cụ chấm bài lập trình tự động cho học phần Cấu trúc dữ liệu", 4: "Cổng tra cứu đề tài khoá luận tốt nghiệp",
              5: "Chatbot hỗ trợ tư vấn tuyển sinh ngành Công nghệ thông tin"}
    ids = {k: innovation(f"gv{k}.cntt.test", rid, t, "Giáo dục") for k, t in titles.items()}
    ids[6] = innovation("gv6.cntt.test", rid, "Quy trình số hoá hồ sơ thực tập doanh nghiệp", "Quản lý", score=False)
    ids[7] = innovation("gv7.cntt.test", rid, "Bộ dữ liệu bài tập SQL có chấm tự động", "Giáo dục", submit=False)
    others = {}
    for pid, t in (("gv1.ck.test", "Đồ gá hàn bán tự động cho bài thực hành hàn MIG"), ("gv1.ddt.test", "Mô hình thực hành PLC điều khiển băng tải phân loại")):
        if user(pid).get("id"):
            try: others[pid] = innovation(pid, rid, t, "Kỹ thuật")
            except Exception as e: print("   (bỏ qua", pid, str(e)[:80], ")")
    LOG["innovations"] = {**{f"gv{k}": v for k, v in ids.items()}, **others}
    m2 = call("gv1.cntt.test", "GET", f"/api/documents/innovation/{ids[1]}")["result"]
    doc2 = next(x for x in m2 if "Mẫu 2" in (x.get("templateName") or x.get("name") or "") or x.get("templateType") == "MAU_2")
    inp = call("gv1.cntt.test", "GET", f"/api/documents/{doc2.get('id') or doc2.get('documentId')}/input")["result"]["values"]
    check("2. tác giả gửi ô ký đơn vị → bị bỏ", "chu_ky_don_vi" not in inp, f"{len(ids)} bài CNTT + {len(others)} bài khoa khác")

    # ── Chấm Khoa + gia hạn khi đã có hội đồng ──────────────────────────────
    jump(rid, 2)
    r = call("gv7.cntt.test", "POST", f"/api/innovations/{ids[7]}/submit", ok=False)
    check("3. hết hạn nộp: gv7 bị chặn", r["_status"] >= 400, r.get("message"))
    dept = user(TK).get("departmentId")
    h1, _ = council("KHOA", TK, "Hội đồng Khoa CNTT số 1", rid, dept, [(TK, "CHU_TICH"), ("gv7.cntt.test", "THU_KY"), ("gv6.cntt.test", "UY_VIEN")])
    h2, _ = council("KHOA", TK, "Hội đồng Khoa CNTT số 2", rid, dept, [("gv2.cntt.test", "CHU_TICH"), ("gv3.cntt.test", "THU_KY"), ("gv4.cntt.test", "UY_VIEN")])
    LOG["councils"] = {"khoa1": h1, "khoa2": h2}
    r = call(TK, "POST", f"/api/innovation-rounds/{rid}/department-schedules/{dept}/extend", {"submissionEnd": d(2)}, ok=False)
    r2 = call("gv7.cntt.test", "POST", f"/api/innovations/{ids[7]}/submit", ok=False)
    s7 = status(ids[7])
    check("4. Khoa gia hạn → gv7 nộp được, vào HĐ số 2 (gv7 ngồi HĐ số 1), gắn Nộp trễ",
          r["_status"] < 400 and r2["_status"] < 400 and ids[7] in placed(h2) and s7.get("lateSubmitted"), f"{s7.get('status')} late={s7.get('lateSubmitted')}")
    ids[8] = innovation("gv8.cntt.test", rid, "Trang luyện phỏng vấn kỹ thuật cho sinh viên năm cuối", "Giáo dục")
    check("5. gv8 nộp trễ vào hội đồng ít bài hơn", ids[8] in placed(h1) + placed(h2), "HĐ1" if ids[8] in placed(h1) else "HĐ2")
    # khoa khác: lập hội đồng nếu có đủ người
    for pid, iid in others.items():
        code = pid.split(".")[1]; qtk = f"qtk.{code}.test"; mem = [f"gv{i}.{code}.test" for i in (2, 3, 4)]
        od = user(pid).get("departmentId")
        if all(user(m).get("id") for m in mem) and user(qtk).get("id"):
            cid, cr = council("KHOA", qtk, f"Hội đồng Khoa {code.upper()} số 1", rid, od, [(mem[0], "CHU_TICH"), (mem[1], "THU_KY"), (mem[2], "UY_VIEN")])
            if cid: LOG["councils"][f"khoa_{code}"] = cid; score_all(cid, mem, {iid: 0.88})
            call(qtk, "POST", f"/api/innovation-rounds/{rid}/department-schedules/{od}/finish-scoring", ok=False)

    # ── Chấm, duyệt thẳng, kết thúc ──────────────────────────────────────────
    pct = {ids[1]: 0.92, ids[2]: 0.6, ids[3]: 0.88, ids[4]: 0.85, ids[5]: 0.55, ids[7]: 0.9, ids[8]: 0.6}
    bad = score_all(h1, [TK, "gv7.cntt.test", "gv6.cntt.test"], pct) + score_all(h2, ["gv2.cntt.test", "gv3.cntt.test", "gv4.cntt.test"], pct)
    check("6. hai hội đồng khoa chấm đủ phiếu", not bad, "; ".join(bad[:2]) or "OK")
    r = call(TK, "POST", "/api/faculty-decisions", {"innovationIds": [ids[6]], "approve": True}, ok=False)
    check("7. Khoa duyệt thẳng bài không chấm điểm", r["_status"] < 400, r.get("message"))
    r = call(TK, "POST", f"/api/innovation-rounds/{rid}/department-schedules/{dept}/finish-scoring", ok=False)
    st = {k: status(v).get("status") for k, v in ids.items()}
    want = {1: "KHOA_APPROVED", 2: "KHOA_REJECTED", 3: "KHOA_APPROVED", 4: "KHOA_APPROVED", 5: "KHOA_REJECTED", 6: "KHOA_APPROVED", 7: "KHOA_APPROVED", 8: "KHOA_REJECTED"}
    check("8. kết thúc Chấm Khoa CNTT, kết luận đúng phiếu", r["_status"] < 400 and st == want, json.dumps(st))

    # ── Ký Mẫu 2 + Mẫu 3 ─────────────────────────────────────────────────────
    pend = call(TK, "GET", f"/api/unit-signatures?signed=false&roundId={rid}&size=100")["result"]["content"]
    r = call(TK, "POST", "/api/unit-signatures/sign", {"documentIds": [p["documentId"] for p in pend], "signature": PNG}, ok=False)
    check("9. QTV khoa chọn tất cả, ký Mẫu 2", len(pend) == 5 and r["_status"] < 400, f"{len(pend)} văn bản, {r.get('result') or r.get('message')}")
    approved = [ids[k] for k in (1, 3, 4, 6, 7)]
    try:
        tid3 = call(TK, "POST", f"/api/unit-minutes/template?roundId={rid}")["result"]
        v3 = latest_version(tid3)
        ctx = {"roundId": rid, "departmentId": dept, "innovationIds": approved}
        res = call(TK, "POST", f"/api/form-templates/{tid3}/resolve", {"versionId": v3["id"], "values": {}, "context": ctx})["result"]
        vals = dict(res["values"])
        for f in v3.get("fieldsV2Json") or []:
            if f["type"] in ("text", "textarea") and isinstance(vals.get(f["name"]), (int, float)): vals[f["name"]] = str(vals[f["name"]])
            if vals.get(f["name"]) in (None, "", []) and f["type"] in ("text", "textarea"): vals[f["name"]] = f.get("placeholder") or "Thống nhất đề nghị Hội đồng Trường xem xét."
            if vals.get(f["name"]) in (None, "") and f["type"] == "date": vals[f["name"]] = d(0)
            if vals.get(f["name"]) in (None, "") and f["type"] == "signature": vals[f["name"]] = PNG
        g = call(TK, "POST", f"/api/form-templates/{tid3}/marker-generate", {"versionId": v3["id"], "values": vals, "missingPolicy": "blank", "context": res["context"]}, ok=False)
        mins = call(TK, "GET", f"/api/unit-minutes?roundId={rid}&size=20")["result"]
        n = len(mins.get("content", mins) if isinstance(mins, dict) else mins)
        check("10. lập Mẫu 3 (biên bản họp) cho 5 bài Khoa duyệt", g["_status"] < 400 and n >= 1, g.get("message") or f"{n} biên bản")
    except Exception as e:
        check("10. lập Mẫu 3", False, str(e)[:150])

    # ── Hội đồng Trường ──────────────────────────────────────────────────────
    jump(rid, 3)
    ht, cr = council("TRUONG", QLKH, "Hội đồng sáng kiến cấp Trường", rid, None, [("cthd.test", "CHU_TICH"), ("tvhd1.test", "THU_KY"), ("tvhd2.test", "UY_VIEN"), ("tvhd3.test", "UY_VIEN")])
    LOG["councils"]["truong"] = ht
    bad = score_all(ht, ["cthd.test", "tvhd1.test", "tvhd2.test", "tvhd3.test"], {ids[1]: 0.9, ids[3]: 0.86, ids[4]: 0.6, ids[7]: 0.88, **{v: 0.85 for v in others.values()}}) if ht else [cr.get("message")]
    r = call(QLKH, "POST", f"/api/councils/{ht}/complete", ok=False) if ht else {"_status": 400}
    st = {k: status(ids[k]).get("status") for k in (1, 3, 4, 7)}
    check("11. Hội đồng Trường chấm và kết luận (3 đạt, 1 không đạt)", not bad and st == {1: "TRUONG_APPROVED", 3: "TRUONG_APPROVED", 4: "TRUONG_REJECTED", 7: "TRUONG_APPROVED"},
          ("; ".join(bad[:2]) + " " + json.dumps(st)).strip())

    # ── Công bố ──────────────────────────────────────────────────────────────
    jump(rid, 4)
    pend = call(QLKH, "GET", f"/api/recognition-decisions/pending?roundId={rid}&size=100")["result"]["content"]
    pdf = open(os.path.join(os.path.dirname(__file__), "..", "live-fe2", "data", "QD-215-QD-DHCN.pdf"), "rb").read()
    num = f"{dt.date.today().strftime('%d%m')}/QĐ-ĐHCN-SK3"
    r = requests.post(f"{BE}/api/recognition-decisions", headers={**UA, "Authorization": "Bearer " + token(QLKH)},
                      data={"roundId": rid, "decisionNumber": num, "issuedDate": d(0), "innovationIds": [p["innovationId"] for p in pend]},
                      files={"file": ("QD-cong-nhan-dot-3.pdf", pdf, "application/pdf")})
    fin = {k: status(ids[k]).get("status") for k in (1, 3, 6, 7)}
    check("12. QLKH công bố (bài Trường duyệt + bài không chấm điểm Khoa duyệt) → Đã công nhận",
          r.status_code == 200 and all(v == "FINAL_APPROVED" for v in fin.values()), f"QĐ {num}, {len(pend)} bài, {json.dumps(fin)}")

    # ── Lịch sử hồ sơ ────────────────────────────────────────────────────────
    h = [e["label"] for e in call("gv7.cntt.test", "GET", f"/api/innovations/{ids[7]}/history")["result"]]
    sig = call("gv7.cntt.test", "GET", f"/api/unit-signatures/innovation/{ids[7]}")["result"]
    check("13. lịch sử bài nộp trễ đi đủ các mốc tới công nhận, có lần ký đơn vị",
          h[0] == "Nộp sáng kiến" and "Hội đồng Khoa thông qua" in h and "Hội đồng Trường thông qua" in h and h[-1] == "Được công nhận" and len(sig) == 1, " → ".join(h))
    h6 = [e["label"] for e in call("gv6.cntt.test", "GET", f"/api/innovations/{ids[6]}/history")["result"]]
    check("14. lịch sử bài không chấm điểm: Nộp → Khoa duyệt → Được công nhận", h6[0] == "Nộp sáng kiến" and "Khoa duyệt" in h6 and h6[-1] == "Được công nhận"
          and not any("thông qua" in x for x in h6), " → ".join(h6))

    ok = sum(1 for _, c, _ in RESULTS if c)
    print(f"\n{ok}/{len(RESULTS)} ca đạt"); LOG["results"] = [{"case": c, "pass": p, "detail": x} for c, p, x in RESULTS]
    json.dump(LOG, open(os.path.join(os.path.dirname(__file__), "results_fe2.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)


if __name__ == "__main__":
    try: main()
    except Exception as e:
        print("DỪNG GIỮA CHỪNG:", str(e)[:600]); json.dump(LOG, open(os.path.join(os.path.dirname(__file__), "results_fe2.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1); sys.exit(1)
