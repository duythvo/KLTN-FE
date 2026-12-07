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


# ---------- SK-13: đợt riêng có Mẫu 2 kèm ô tự tính (mẫu của đợt đang hoạt động bị khoá nên thêm phiên bản lúc đợt còn Nháp) ----------
ROUND13 = "[E2E] Đợt SK-13 ô tự tính"
SCORE_FIELDS = [("diem_hieu_qua", "Điểm tự đánh giá – hiệu quả"), ("diem_kha_nang_ap_dung", "Điểm tự đánh giá – khả năng áp dụng"),
                ("tong_diem_tu_danh_gia", "Tổng điểm tự đánh giá")]


def computed_version(tid):
    """Thêm vào Mẫu 2 (tid) 2 ô điểm + 1 ô tổng tự cộng (compute sum), mỗi ô là một content control kltn:* cuối văn bản."""
    import io, zipfile, subprocess
    v = latest(tid); vid = v.get("id") or v.get("versionId")
    fields = json.loads(subprocess.check_output(["docker", "exec", "kltn-postgres", "psql", "-U", "kltn", "-d", "kltn", "-Atc",
        f"select fields_v2_json from template_version where template_version_id='{vid}'"]).decode("utf-8"))
    if any(f["name"] == SCORE_FIELDS[2][0] for f in fields): return
    h = {"Authorization": "Bearer " + token(ADMIN)}
    compiled = requests.get(f"{BE}/api/form-templates/{tid}/marker-versions/{vid}/compiled", headers=h).content
    original = requests.get(f"{BE}/api/form-templates/{tid}/marker-versions/{vid}/original", headers=h).content
    para = lambda i, n, l: (f'<w:p><w:r><w:t xml:space="preserve">{l}: </w:t></w:r><w:sdt><w:sdtPr><w:alias w:val="{l}"/>'
                            f'<w:tag w:val="kltn:{n}"/><w:id w:val="{91000 + i}"/><w:text/></w:sdtPr><w:sdtContent><w:r><w:t>[{n}]</w:t></w:r>'
                            f'</w:sdtContent></w:sdt></w:p>')
    zin = zipfile.ZipFile(io.BytesIO(compiled)); buf = io.BytesIO(); zout = zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED)
    for it in zin.infolist():
        data = zin.read(it.filename)
        if it.filename == "word/document.xml":
            x = data.decode("utf-8"); k = x.rfind("<w:sectPr")
            data = (x[:k] + "".join(para(i, n, l) for i, (n, l) in enumerate(SCORE_FIELDS)) + x[k:]).encode("utf-8")
        zout.writestr(it, data)
    zout.close()
    (a, la), (b, lb), (t, lt) = SCORE_FIELDS
    fields += [{"name": a, "label": la, "type": "number", "required": False, "confidence": 1.0, "min": 0, "max": 50},
               {"name": b, "label": lb, "type": "number", "required": False, "confidence": 1.0, "min": 0, "max": 50},
               {"name": t, "label": lt, "type": "number", "required": False, "confidence": 1.0, "compute": {"op": "sum", "of": [a, b]}}]
    detail = call(ADMIN, "GET", f"/api/form-templates/{tid}")["result"]
    meta = {"name": detail.get("name"), "templateType": "MAU_2", "engineVersion": "v3", "schemaVersion": 2, "fields": fields,
            "targetAudience": detail.get("targetAudience"), "originalSha256": hashlib.sha256(original).hexdigest()}
    D = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    r = requests.post(f"{BE}/api/form-templates/{tid}/marker-versions", headers=h, files={
        "metadata": ("metadata.json", json.dumps(meta, ensure_ascii=False).encode(), "application/json"),
        "original": ("original.docx", original, D), "compiled": ("compiled.docx", buf.getvalue(), D)})
    r.raise_for_status()


def computed_round():
    """Đợt SK-13 (tạo một lần): Mẫu 1 như đợt chính, Mẫu 2 có ô tự tính. Trả id đợt (chưa mở nộp)."""
    rows = call(ADMIN, "GET", "/api/innovation-rounds?size=100")["result"]["content"]
    rid = next((r["id"] for r in rows if r["name"] == ROUND13), None)
    if rid: return rid
    ph = lambda o, n, t, s, e, lvl, dl=False: {"name": n, "phaseTypeEnum": t, "startDate": day(s), "endDate": day(e),
                                               "reviewCouncilLevel": lvl, "phaseOrer": o, "isDeadline": dl, "allowLateSubmission": False}
    r = call(ADMIN, "POST", "/api/innovation-rounds", {"name": ROUND13, "academicYear": "2027-2028", "startDate": day(1), "endDate": day(40),
        "innovationPhaseRequests": [ph(1, "Nộp hồ sơ", "SUBMISSION", 1, 10, "KHOA", True), ph(2, "Khoa chấm", "SCORING", 11, 20, "KHOA"),
                                    ph(3, "Trường chấm", "SCORING", 21, 30, "TRUONG"), ph(4, "Công bố", "ANNOUNCEMENT", 31, 40, "TRUONG")]})["result"]
    rid = r["innovationRound"]["id"]
    ids = [call(ADMIN, "POST", f"/api/form-templates/{lib}/clone-to-round/{rid}")["result"]["id"] for lib in (MAU1, MAU2)]
    computed_version(ids[1])
    for t in ids: call(ADMIN, "POST", f"/api/form-templates/{t}/activate")
    return rid


# ---------- SK-27: đợt đánh giá viên chức cùng năm học (2027-2028) ở GĐ1 Kê khai, gv7 đủ 12 tháng loại A ----------
EES_FORMS = ["MAU_01", "MAU_06_CSTDCS", "MAU_1_TO_TRINH", "MAU_4_TAP_THE_LDTT", "MAU_5_TAP_THE_LDXS", "MAU_07_DON_VI"]


def cstdcs_period(user_id, year="2027-2028"):
    import subprocess
    A = "/api/ees/v1"
    p = next((x for x in call(ADMIN, "GET", f"{A}/periods")["result"] or [] if x["academicYear"] == year), None)
    if not p:
        tpl = {c: call(ADMIN, "POST", f"{A}/form-templates/{c}/v3/default", {})["result"]["templateId"] for c in EES_FORMS}
        p = call(ADMIN, "POST", f"{A}/periods", {"academicYear": year, "name": f"[E2E] Đánh giá viên chức {year}",
            "startDate": day(2), "ratingDeadline": day(1), "personalDeadline": day(60), "reviewDeadline": day(70),
            "unitDeadline": day(80), "endDate": day(120), "guidanceDocNumber": "882/HD-ĐHCN", "guidanceDocDate": day(0),
            "templates": tpl})["result"]
        call(ADMIN, "PATCH", f"{A}/periods/{p['id']}/status?status=PREPARING")
        call(ADMIN, "POST", f"{A}/periods/{p['id']}/end-stage-early", {"stage": "STAGE_1_INDIVIDUAL", "action": "REOPEN_STAGE"})
    y1 = int(year[:4])
    subprocess.check_call(["docker", "exec", "kltn-postgres", "psql", "-U", "kltn", "-d", "kltn", "-qc",
        "insert into ees_monthly_ratings(id,created_at,month,rating,user_id,year,period_id,note) "
        f"select gen_random_uuid()::text, now(), m, 'A', '{user_id}', case when m>=8 then {y1} else {y1 + 1} end, '{p['id']}', '[E2E] SK-27' "
        "from generate_series(1,12) m on conflict do nothing"])
    return p["id"]


if __name__ == "__main__":
    print("Mẫu 1 version", authors_version().get("versionNumber"))
    rid = round_id() or create_round()
    print("round", rid, call(ADMIN, "GET", f"/api/innovation-rounds/{rid}/operation-window")["result"])
