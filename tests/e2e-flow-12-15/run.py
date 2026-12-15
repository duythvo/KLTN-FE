"""E2E nghiệp vụ 12-15 trên BE local (cổng 8081, APP_TEST_TOOLS_ENABLED=true, DB kltn-postgres).

Luồng: tạo đợt → nộp → sang Chấm Khoa → lập 2 hội đồng → bài nộp trễ bị chặn → Khoa gia hạn → nộp trễ vào đúng hội đồng
→ QLKH gia hạn Chấm Khoa (dời dây chuyền + lịch khoa đi theo) → chấm → bài không chấm điểm Khoa duyệt thẳng
→ chặn kết thúc khi còn bài chưa xếp hội đồng → kết thúc Chấm Khoa → ký Mẫu 2 → lịch sử hồ sơ → công bố bài không chấm điểm.
python -I -X utf8 run.py
"""
import base64, datetime as dt, json, os, subprocess, sys, uuid
import requests

sys.stdout.reconfigure(encoding="utf-8")
BE = os.environ.get("BE", "http://localhost:8081")
PW = os.environ.get("SK_TEST_PASSWORD", "SkTest@2026")
MAU1, MAU2 = "11305f93-0756-44a0-b3fd-5045954d32a6", "d7123864-5b49-43d6-8362-1d0a61356c20"
TAG = dt.datetime.now().strftime("%H%M%S")
ADMIN, QLKH, TK = "admin", "qlkh.test", "tk.cntt.test"
OTHER = "tvhd3.test"  # tác giả khoa khác (Ban Giám hiệu) — đối chứng
COLS = ["ngay_thang_nam_sinh", "noi_cong_tac_hoac", "chuc_danh", "trinh_do_chuyen_mon", "ty_le_dong_gop"]
PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
_tok, RESULTS = {}, []


def token(pid):
    if pid not in _tok:
        r = requests.post(BE + "/auth/token", json={"personalId": pid, "password": PW}, timeout=60); r.raise_for_status()
        _tok[pid] = r.json()["result"]["token"]
    return _tok[pid]


def call(pid, method, path, body=None, ok=True, **kw):
    r = requests.request(method, BE + path, json=body, headers={"Authorization": "Bearer " + token(pid)}, timeout=180, **kw)
    try: data = r.json()
    except Exception: data = {"raw": r.text[:300]}
    if ok and r.status_code >= 400: raise RuntimeError(f"HTTP {r.status_code} {method} {path}: {json.dumps(data, ensure_ascii=False)[:500]}")
    data["_status"] = r.status_code
    return data


def q(sql):
    return subprocess.check_output(["docker", "exec", "kltn-postgres", "psql", "-U", "kltn", "-d", "kltn", "-At", "-c", sql]).decode().strip()


def check(case, cond, detail):
    RESULTS.append((case, bool(cond), detail)); print(("✓" if cond else "✗"), case, "—", detail)


def day(o): return (dt.date.today() + dt.timedelta(days=o)).isoformat() + "T00:00:00.000Z"
def d(o): return (dt.date.today() + dt.timedelta(days=o)).isoformat()
def uid(pid): return q(f"select user_id from users where personal_id='{pid}'")
def jump(rid, phase): return call(ADMIN, "POST", f"/api/test-tools/innovation-rounds/{rid}/jump?phaseOrder={phase}")["message"]


def templates(rid):
    rows = q(f"select ft.formt_template_id, ft.template_type, tv.template_version_id from form_template ft join template_version tv on tv.form_template_id=ft.formt_template_id where ft.innovation_round_id='{rid}' order by tv.version_number")
    return {t: (fid, vid) for fid, t, vid in (r.split("|") for r in rows.splitlines())}


MAU2_DATA = {"ten_sang_kien": "SK", "linh_vuc_ap_dung": "Giáo dục", "tinh_trang_giai_phap": "Đã biết", "muc_dich_cua_giai": "Mục đích",
             "kha_nang_ap_dung": "Áp dụng toàn trường", "hieu_qua_loi_ich": "Tiết kiệm thời gian", "cac_thong_tin_can": "Không",
             "cam_ket_khong_sao": "Cam kết", "xac_nhan_cua_don": PNG}  # ô ký đơn vị: tác giả gửi lên cũng phải bị bỏ


def innovation(pid, rid, name, score=True, submit=True):
    iid = call(pid, "POST", "/api/innovations", {"innovationRoundId": rid, "innovationName": name, "isScore": score, "action": "DRAFT", "coInnovations": []})["result"]["id"]
    t = templates(rid)
    for f in ("MAU_1", "MAU_2"):
        fid, vid = t[f]
        ctx = {"innovationId": iid, "roundId": rid}
        if f == "MAU_1":
            res = call(pid, "POST", f"/api/form-templates/{fid}/resolve", {"versionId": vid, "values": {}, "context": ctx})["result"]
            data = dict(res["values"]); data.update({"kinh_gui": "Hội đồng sáng kiến Trường", "ten_sang_kien": name, "chu_dau_tu_tao_ra_sang_kien": "Trường ĐHCN"})
            for i, row in enumerate(data.get("bang_2", [])):
                row.update({c: f"{c[:8]} {i}" for c in COLS})
            ctx = res["context"]
        else:
            data = dict(MAU2_DATA, ten_sang_kien=name)
        call(pid, "POST", "/api/documents/generate", {"innovationId": iid, "formTemplateId": fid, "templateVersionId": vid, "formData": data, "context": ctx, "draft": False})
    if submit: call(pid, "POST", f"/api/innovations/{iid}/submit")
    return iid


def score(pid, cid, iid, pct):
    ctx = call(pid, "GET", f"/api/councils/{cid}/innovations/{iid}/scoring-context")["result"]
    crit, total = [], 0
    for c in ctx["criteria"]:
        if c.get("scoringMode") == "LEVEL" and c.get("subCriteria"):
            target = c["maxScore"] * pct
            lv = min(c["subCriteria"], key=lambda s: abs((s["maxScore"] or 0) - target)); crit.append({"id": c["id"], "selectedLevelId": lv["id"]}); total += lv["maxScore"] or 0
        elif c.get("subCriteria"):
            subs = [{"id": s["id"], "score": round((s["maxScore"] or 0) * pct)} for s in c["subCriteria"]]
            crit.append({"id": c["id"], "subCriteriaScores": subs}); total += sum(s["score"] for s in subs)
        else:
            v = round((c["maxScore"] or 0) * pct); crit.append({"id": c["id"], "score": v}); total += v
    passing = ctx.get("passingScore", 80)
    body = {"actualScore": total, "scoreLevel": "DAT" if total >= passing else "KHONG_DAT", "content": {
        "criteriaScores": crit, "strengths": "Điểm mạnh", "weaknesses": "Điểm yếu", "recommendations": "Kiến nghị",
        "hasViolation": False, "violation": None, "decision": "THONG_QUA" if total >= passing else "KHONG_THONG_QUA",
        "evaluatedAt": dt.datetime.now(dt.timezone.utc).isoformat()}}
    r = call(pid, "POST", f"/api/councils/{cid}/innovations/{iid}/scores", body, ok=False)
    return r, total


def council(name, rid, dept, members):
    body = {"name": name, "level": "KHOA", "roundId": rid, "departmentId": dept, "startDate": day(0), "endDate": day(9),
            "members": [{"userId": uid(p), "role": role} for p, role in members]}
    r = call(TK, "POST", "/api/councils/department", body)
    return (r.get("result") or {}).get("id")


def main():
    # ── 1. Đợt + mẫu ──────────────────────────────────────────────────────────
    ph = lambda o, n, t, s, e, lvl: {"name": n, "phaseTypeEnum": t, "startDate": day(s), "endDate": day(e), "reviewCouncilLevel": lvl,
                                     "phaseOrer": o, "isDeadline": False, "allowLateSubmission": False}
    rid = call(ADMIN, "POST", "/api/innovation-rounds", {"name": f"[E2E-1215] Đợt gia hạn {TAG}", "academicYear": "2027-2028",
        "startDate": day(1), "endDate": day(40), "innovationPhaseRequests": [ph(1, "Nộp hồ sơ", "SUBMISSION", 1, 10, "KHOA"),
        ph(2, "Khoa chấm", "SCORING", 11, 20, "KHOA"), ph(3, "Trường chấm", "SCORING", 21, 30, "TRUONG"), ph(4, "Công bố", "ANNOUNCEMENT", 31, 40, "TRUONG")]})["result"]["innovationRound"]["id"]
    for lib in (MAU1, MAU2):
        t = call(ADMIN, "POST", f"/api/form-templates/{lib}/clone-to-round/{rid}")["result"]; call(ADMIN, "POST", f"/api/form-templates/{t['id']}/activate")
    jump(rid, 1)
    print("round", rid)
    fields = json.loads(q(f"select tv.fields_v2_json from template_version tv join form_template ft on ft.formt_template_id=tv.form_template_id where ft.innovation_round_id='{rid}' and ft.template_type='MAU_2' order by tv.version_number desc limit 1"))
    unit = [f for f in fields if f["name"] == "xac_nhan_cua_don"]
    check("M2-1 ô ký đơn vị của Mẫu 2 trong đợt mang fillStep 2", unit and unit[0].get("fillStep") == 2, json.dumps(unit, ensure_ascii=False)[:120])

    # ── 2. Nộp ──────────────────────────────────────────────────────────────
    ids = {p: innovation(f"gv{p}.cntt.test", rid, f"[E2E-1215] SK gv{p} {TAG}") for p in (1, 2, 3, 4, 5)}
    ids[6] = innovation("gv6.cntt.test", rid, f"[E2E-1215] SK không chấm gv6 {TAG}", score=False)
    ids[7] = innovation("gv7.cntt.test", rid, f"[E2E-1215] SK trễ gv7 {TAG}", submit=False)
    other = innovation(OTHER, rid, f"[E2E-1215] SK khoa khác {TAG}")
    m2 = q(f"select gd.input_values_json from generated_documents gd join form_template ft on ft.formt_template_id=gd.form_template_id where gd.innovation_id='{ids[1]}' and ft.template_type='MAU_2'")
    check("M2-2 tác giả gửi giá trị ô ký đơn vị → bị bỏ", "xac_nhan_cua_don" not in json.loads(m2), "input_values không có xac_nhan_cua_don")

    # ── 3. Sang Chấm Khoa + 2 hội đồng ────────────────────────────────────────
    jump(rid, 2)
    r = call("gv7.cntt.test", "POST", f"/api/innovations/{ids[7]}/submit", ok=False)
    check("NT-1 hết hạn nộp: gv7 nộp bị chặn", r["_status"] >= 400, f"HTTP {r['_status']} {r.get('message')}")
    dept = q("select department_id from users where personal_id='tk.cntt.test'")
    h1 = council(f"[E2E-1215] HĐ1 {TAG}", rid, dept, [(TK, "CHU_TICH"), ("gv7.cntt.test", "THU_KY"), ("gv6.cntt.test", "UY_VIEN")])
    h2 = council(f"[E2E-1215] HĐ2 {TAG}", rid, dept, [("gv2.cntt.test", "CHU_TICH"), ("gv3.cntt.test", "THU_KY"), ("gv4.cntt.test", "UY_VIEN")])
    # lập hội đồng khoa: hệ thống tự chia các bài đang chờ
    def placed(cid): return q(f"select innovation_id from council_innovations where council_id='{cid}'").split()
    a1, a2 = placed(h1), placed(h2)
    scored = {ids[k] for k in (1, 2, 3, 4, 5)}
    check("HD-0 lập 2 hội đồng: 5 bài có chấm điểm được chia hết, không trùng", set(a1) | set(a2) >= scored and not set(a1) & set(a2), f"HĐ1 {len(a1)} bài, HĐ2 {len(a2)} bài")
    first = next(i for i in a1 if i in scored)
    pre, _ = score(TK, h1, first, 0.9)
    check("HD-1 chấm trước 1 bài ở HĐ1", pre["_status"] < 400, f"HTTP {pre['_status']} {pre.get('message')}")

    # ── 4. Khoa gia hạn Nộp khi đã có hội đồng ─────────────────────────────────
    r = call(TK, "POST", f"/api/innovation-rounds/{rid}/department-schedules/{dept}/extend", {"submissionEnd": d(2)}, ok=False)
    check("GH-1 Khoa gia hạn Nộp tới +2 ngày", r["_status"] < 400, f"HTTP {r['_status']} {r.get('message')}")
    r = call("gv7.cntt.test", "POST", f"/api/innovations/{ids[7]}/submit", ok=False)
    check("GH-2 sau gia hạn gv7 nộp được", r["_status"] < 400, f"HTTP {r['_status']} {r.get('message')}")
    where7 = q(f"select c.name from council_innovations ci join councils c on c.council_id=ci.council_id where ci.innovation_id='{ids[7]}'")
    check("GH-3 bài gv7 (thành viên HĐ1) vào HĐ2", "HĐ2" in where7, where7 or "chưa vào hội đồng")
    st7 = q(f"select status||'|'||late_submitted::text from innovations where id='{ids[7]}'")
    check("GH-4 bài gv7: Chờ Khoa xét + cờ Nộp trễ", st7 == "PENDING_KHOA_REVIEW|true", st7)
    loads = {h1: len(placed(h1)), h2: len(placed(h2))}
    lighter = "HĐ1" if loads[h1] <= loads[h2] else "HĐ2"
    ids[8] = innovation("gv8.cntt.test", rid, f"[E2E-1215] SK trễ gv8 {TAG}")
    where8 = q(f"select c.name from council_innovations ci join councils c on c.council_id=ci.council_id where ci.innovation_id='{ids[8]}'")
    check(f"GH-5 bài gv8 vào hội đồng ít bài hơn ({lighter}: HĐ1 {loads[h1]} / HĐ2 {loads[h2]})", lighter in where8, where8 or "chưa vào hội đồng")
    moved = q(f"select c.name from council_innovations ci join councils c on c.council_id=ci.council_id where ci.innovation_id='{first}'")
    check("GH-6 bài đã có phiếu không bị chuyển", "HĐ1" in moved, moved)
    notes = q(f"select count(*) from notifications where type='INNOVATION_REASSIGNED' and reference_link like '%{h2}%'")
    check("GH-7 thành viên HĐ2 được báo nhận thêm bài", int(notes) > 0, f"{notes} thông báo")
    r = call(TK, "POST", f"/api/innovation-rounds/{rid}/department-schedules/{dept}/extend", {"submissionEnd": d(1)}, ok=False)
    check("GH-8 gia hạn rút ngắn bị chặn", r["_status"] >= 400, f"HTTP {r['_status']} {r.get('message')}")
    r = call(TK, "POST", f"/api/innovation-rounds/{rid}/department-schedules/{dept}/extend", {"scoringEnd": d(30)}, ok=False)
    check("GH-9 khoa gia hạn Chấm vượt khung đợt bị chặn", r["_status"] >= 400, f"HTTP {r['_status']} {r.get('message')}")

    # ── 5. QLKH gia hạn Chấm Khoa: dời dây chuyền + lịch khoa đi theo ──────────
    det = call(QLKH, "GET", f"/api/innovation-rounds/{rid}")["result"]
    phases = sorted(det["innovationPhases"], key=lambda p: p["phaseOrder"])
    old_end = q(f"select scoring_end from department_round_schedule where innovation_round_id='{rid}' and department_id='{dept}'")
    body = {"name": det["innovationRound"]["name"], "startDate": det["innovationRound"]["startDate"][:10], "endDate": det["innovationRound"]["endDate"][:10],
            "innovationPhaseRequests": [{"name": p["name"], "phaseTypeEnum": p["phaseType"], "reviewCouncilLevel": p.get("reviewCouncilLevel") if p["phaseType"] == "SCORING" else None,
                                         "startDate": p["startDate"][:10], "endDate": (dt.date.fromisoformat(p["endDate"][:10]) + dt.timedelta(days=5)).isoformat() if p["phaseOrder"] == 2 else p["endDate"][:10],
                                         "description": p.get("description"), "phaseOrer": p["phaseOrder"], "isDeadline": False, "allowLateSubmission": False} for p in phases]}
    r = call(QLKH, "PUT", f"/api/innovation-rounds/{rid}", body, ok=False)
    check("QL-1 QLKH kéo dài Chấm Khoa +5 ngày (chồng Chấm Trường)", r["_status"] < 400, f"HTTP {r['_status']} {r.get('message')}")
    det2 = call(QLKH, "GET", f"/api/innovation-rounds/{rid}")["result"]
    p3_old, p3_new = phases[2]["startDate"][:10], sorted(det2["innovationPhases"], key=lambda p: p["phaseOrder"])[2]["startDate"][:10]
    check("QL-2 Chấm Trường chưa bắt đầu tự lùi theo", p3_new > p3_old, f"{p3_old} → {p3_new}")
    new_end = q(f"select scoring_end from department_round_schedule where innovation_round_id='{rid}' and department_id='{dept}'")
    check("QL-3 lịch Chấm của CNTT (đang kết thúc cùng ngày) lùi theo", new_end > old_end, f"{old_end} → {new_end}")
    cend = q(f"select to_char(end_date,'YYYY-MM-DD') from councils where council_id='{h1}'")
    check("QL-4 hội đồng khoa dời lịch theo lịch khoa", cend == new_end, f"HĐ1 end {cend}, lịch khoa {new_end}")

    # ── 6. Chấm ───────────────────────────────────────────────────────────────
    pct = {ids[1]: 0.9, ids[2]: 0.5, ids[3]: 0.9, ids[4]: 0.9, ids[5]: 0.5, ids[7]: 0.9, ids[8]: 0.5}
    members = {h1: [TK, "gv7.cntt.test", "gv6.cntt.test"], h2: ["gv2.cntt.test", "gv3.cntt.test", "gv4.cntt.test"]}
    bad = []
    for cid in (h1, h2):
        for m in members[cid]:
            for iid in placed(cid):
                if iid not in pct or (m == TK and iid == first and cid == h1): continue
                r, _ = score(m, cid, iid, pct[iid])
                if r["_status"] >= 400: bad.append(f"{m}:{r.get('message')}")
    check("CH-1 mọi thành viên chấm đủ phiếu", not bad, "; ".join(bad[:3]) or "OK")

    # ── 7. Không chấm điểm: Khoa duyệt thẳng ─────────────────────────────────
    r = call(TK, "POST", "/api/faculty-decisions", {"innovationIds": [ids[6]], "approve": True}, ok=False)
    check("KC-1 Khoa duyệt bài không chấm điểm", r["_status"] < 400, f"HTTP {r['_status']} {r.get('message')}")
    r = call(TK, "POST", "/api/faculty-decisions", {"innovationIds": [ids[1]], "approve": True}, ok=False)
    check("KC-2 duyệt thẳng bài có chấm điểm bị chặn", r["_status"] >= 400, r.get("message"))
    r = call(TK, "POST", "/api/faculty-decisions", {"innovationIds": [other], "approve": True}, ok=False)
    check("KC-3 duyệt bài khoa khác bị chặn", r["_status"] >= 400, r.get("message"))

    # ── 8. Kết thúc Chấm Khoa ─────────────────────────────────────────────────
    odept = q(f"select department_id from users where personal_id='{OTHER}'")
    r = call(ADMIN, "POST", f"/api/innovation-rounds/{rid}/department-schedules/{odept}/finish-scoring", ok=False)
    check("KT-1 khoa còn bài chưa xếp hội đồng: Kết thúc Chấm bị chặn", r["_status"] >= 400, r.get("message"))
    r = call(QLKH, "POST", f"/api/innovation-rounds/{rid}/advance-phase", ok=False)
    check("KT-2 QLKH chuyển giai đoạn khi còn bài chưa xếp HĐ bị chặn", r["_status"] >= 400, r.get("message"))
    r = call(TK, "POST", f"/api/innovation-rounds/{rid}/department-schedules/{dept}/finish-scoring", ok=False)
    check("KT-3 CNTT kết thúc Chấm Khoa", r["_status"] < 400, f"HTTP {r['_status']} {r.get('message')}")
    st = {k: q(f"select status from innovations where id='{v}'") for k, v in ids.items()}
    want = {1: "KHOA_APPROVED", 2: "KHOA_REJECTED", 3: "KHOA_APPROVED", 4: "KHOA_APPROVED", 5: "KHOA_REJECTED", 6: "KHOA_APPROVED", 7: "KHOA_APPROVED", 8: "KHOA_REJECTED"}
    check("KT-4 kết luận Khoa đúng theo phiếu", st == want, json.dumps(st))

    # ── 9. Ký Mẫu 2 ───────────────────────────────────────────────────────────
    pend = call(TK, "GET", "/api/unit-signatures?signed=false&size=100")["result"]["content"]
    mine = {p["innovationId"] for p in pend if p.get("roundId") == rid}
    approved = {ids[k] for k in (1, 3, 4, 6, 7)}
    check("KY-1 chờ ký = đúng 5 bài Khoa duyệt của CNTT (có bài không chấm điểm, không bài bị loại/khoa khác)", mine == approved, f"{len(mine)} bài")
    docs = [p["documentId"] for p in pend if p["innovationId"] in approved]
    r = call(TK, "POST", "/api/unit-signatures/sign", {"documentIds": docs, "signature": PNG}, ok=False)
    check("KY-2 ký tất cả", r["_status"] < 400 and r["result"]["signed"] == 5, f"HTTP {r['_status']} {r.get('result') or r.get('message')}")
    r = call(TK, "POST", "/api/unit-signatures/sign", {"documentIds": docs[:1], "signature": PNG}, ok=False)
    check("KY-3 ký lại bị chặn", r["_status"] >= 400, r.get("message"))
    m2 = q(f"select gd.input_values_json from generated_documents gd join form_template ft on ft.formt_template_id=gd.form_template_id where gd.innovation_id='{ids[7]}' and ft.template_type='MAU_2'")
    check("KY-4 Mẫu 2 đã có chữ ký đơn vị", "xac_nhan_cua_don" in json.loads(m2), "có giá trị xac_nhan_cua_don")
    doc1 = next(p["documentId"] for p in pend if p["innovationId"] == ids[1])
    r = requests.get(f"{BE}/api/documents/{doc1}/download", params={"format": "pdf"}, headers={"Authorization": "Bearer " + token("gv1.cntt.test")})
    check("KY-5 tác giả mở PDF đã ký", r.status_code == 200 and r.content[:4] == b"%PDF", f"HTTP {r.status_code}, {len(r.content)} byte")

    # ── 10. Lịch sử hồ sơ ─────────────────────────────────────────────────────
    h7 = call("gv7.cntt.test", "GET", f"/api/innovations/{ids[7]}/history")["result"]
    s7 = call("gv7.cntt.test", "GET", f"/api/unit-signatures/innovation/{ids[7]}")["result"]
    labels = [e["label"] for e in h7]
    ordered = all(h7[i]["at"] <= h7[i + 1]["at"] for i in range(len(h7) - 1))
    check("LS-1 bài trễ: Nộp (ghi chú Nộp trễ) → Xếp vào HĐ Khoa → HĐ Khoa thông qua, đúng thứ tự thời gian",
          labels[:3] == ["Nộp sáng kiến", "Xếp vào Hội đồng Khoa", "Hội đồng Khoa thông qua"] and h7[0].get("note") == "Nộp trễ" and ordered, " → ".join(labels))
    check("LS-2 có lần ký đơn vị, sau kết luận Khoa", len(s7) == 1 and s7[0]["signedAt"] >= h7[-1]["at"], json.dumps(s7, ensure_ascii=False)[:120])
    ev6 = call("gv6.cntt.test", "GET", f"/api/innovations/{ids[6]}/history")["result"]
    h6 = [e["label"] for e in ev6]
    tracked = all("chỉ theo dõi" in (e.get("note") or "") for e in ev6 if e["label"].startswith("Xếp vào"))
    check("LS-3 bài không chấm điểm: Nộp → (xếp HĐ chỉ theo dõi) → Khoa duyệt, không có kết luận của hội đồng",
          h6[0] == "Nộp sáng kiến" and h6[-1] == "Khoa duyệt" and tracked and not any("thông qua" in x for x in h6), " → ".join(h6))
    h2r = [e["label"] for e in call("gv2.cntt.test", "GET", f"/api/innovations/{ids[2]}/history")["result"]]
    s2 = call("gv2.cntt.test", "GET", f"/api/unit-signatures/innovation/{ids[2]}")["result"]
    check("LS-4 bài bị loại: có 'không thông qua', không có lần ký", "Hội đồng Khoa không thông qua" in h2r and not s2, " → ".join(h2r))

    # ── 11. Công bố bài không chấm điểm ───────────────────────────────────────
    pend = call(QLKH, "GET", f"/api/recognition-decisions/pending?roundId={rid}&size=100")["result"]["content"]
    check("CB-1 bài không chấm điểm Khoa duyệt vào danh sách chờ công bố; bài có điểm chưa qua Trường thì chưa",
          {p["innovationId"] for p in pend} == {ids[6]}, f"{len(pend)} bài")
    pdf = b"%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF"
    r = requests.post(f"{BE}/api/recognition-decisions", headers={"Authorization": "Bearer " + token(QLKH)},
                      data={"roundId": rid, "decisionNumber": f"E2E-{TAG}/QĐ", "issuedDate": d(0), "innovationIds": [ids[6]]},
                      files={"file": ("qd.pdf", pdf, "application/pdf")})
    check("CB-2 công bố bài không chấm điểm", r.status_code == 200, f"HTTP {r.status_code} {r.text[:120]}")
    check("CB-3 trạng thái Đã công nhận", q(f"select status from innovations where id='{ids[6]}'") == "FINAL_APPROVED", "")

    ok = sum(1 for _, c, _ in RESULTS if c)
    print(f"\n{ok}/{len(RESULTS)} ca đạt")
    json.dump([{"case": c, "pass": p, "detail": x} for c, p, x in RESULTS], open(os.path.join(os.path.dirname(__file__), "results.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)


if __name__ == "__main__":
    try: main()
    except Exception as e:
        print("DỪNG GIỮA CHỪNG:", e); sys.exit(1)
