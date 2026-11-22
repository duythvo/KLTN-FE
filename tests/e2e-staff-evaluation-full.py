"""Kiểm thử E2E toàn bộ quy trình Đánh giá, phân loại viên chức & xét thi đua — từ kê khai cá nhân tới vòng Trường và ban hành QĐ.
Kịch bản: docs/kich-ban-test-danh-gia-vien-chuc.md (mỗi bước in mã TC-xx để đối chiếu).

Cách chạy (BE :8080 và FE :5173 đang chạy, đã cài playwright cho Python):
    python -I tests/e2e-staff-evaluation-full.py [năm-học]   # ví dụ 2090-2091; bỏ trống = tự chọn năm chưa dùng

Ghi vào DB dev: tạo một đợt [TEST] riêng (năm học tương lai), tạm ĐÓNG đợt đang mở rồi MỞ LẠI khi xong; tạm gán chữ ký cho
superadmin (Chủ tịch HĐ trường) rồi trả lại như cũ. Không dùng API seed dev (API đó ghi đè vai trò / mật khẩu tài khoản).
In PASS/FAIL cho từng bước, chạy tiếp khi một bước hỏng; mã thoát 0 khi tất cả PASS."""
import json, sys, os, uuid, urllib.request, urllib.error, datetime as dt, traceback
sys.stdout.reconfigure(encoding="utf-8")

BE, FE = "http://localhost:8080", "http://localhost:5173"
SHOT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "e2e-staff-eval-shots")
PW = {"superadmin": "password123", "tv_hoidong": "password123"}
SIG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="
PDF = b"%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n"
A = "/api/ees/v1"
HTXS, HTT, HTNV = "HOAN_THANH_XUAT_SAC_NHIEM_VU", "HOAN_THANH_TOT_NHIEM_VU", "HOAN_THANH_NHIEM_VU"
LDTT, CSTDCS = "TITLE_LDTT_CN", "TITLE_CSTDCS"

LEADER, SECRETARY, PARTY_SEC = "truongkhoa_cntt", "thuky_cntt", "bithu_chibo"
TCHC, CHAIR = "hoidong_truong", "superadmin"          # hoidong_truong: ADMIN_TCHC + TV_HOI_DONG_TRUONG; superadmin: CHU_TICH_HD_TRUONG
CSTDCS_PEOPLE = ["truongkhoa_cntt", "gv_cntt_04", "gv_cntt_06", "gv_cntt_07", "gv_cntt_08"]   # + gv_dangvien (tự kê khai)
LDTT_PEOPLE = ["bithu_chibo", "thuky_cntt", "gv_cntt_01", "gv_cntt_02", "gv_cntt_03"] + [f"gv_cntt_{i:02d}" for i in range(9, 21)]
HTNV_PEOPLE = ["gv_cntt_05"]
DISAGREED = "gv_cntt_03"   # vòng 1 tập thể không đồng ý mức tự xếp loại → đơn vị xếp loại lại

MAU06 = json.dumps({
    "birthDate": "15/05/1985", "gender": "Nữ", "ethnicity": "Kinh", "homeTown": "Hà Nội", "residence": "Gò Vấp, TP.HCM",
    "educationLevel": "Đại học", "degree": "Tiến sĩ", "position": "Giảng viên",
    "duties": "[TEST] Giảng dạy các học phần chuyên ngành CNTT, hướng dẫn khóa luận và nghiên cứu khoa học theo phân công.",
    "results": "[TEST] Hoàn thành 130% định mức giờ chuẩn; chủ trì 01 đề tài NCKH cấp Trường loại Xuất sắc; 02 bài báo Scopus.",
    "initiativeName": "[TEST] Ứng dụng AI tự động chấm bài thực hành lập trình",
    "decisionNumber": "128/QĐ-ĐHCN ngày 15/03/2025 của Hiệu trưởng",
    "initiativeSummary": "[TEST] Giảm 85% thời gian chấm bài thực hành cho hơn 1.200 sinh viên.",
    "ratingsHistory": [{"year": "2024 - 2025", "content": "Hoàn thành xuất sắc nhiệm vụ", "decision": "QĐ 1045/QĐ-ĐHCN"}],
    "titlesHistory": [{"year": "2024 - 2025", "content": "Lao động tiên tiến", "decision": "QĐ 1045/QĐ-ĐHCN"}],
    "awardsHistory": []}, ensure_ascii=False)
UNIT_CRITERIA = json.dumps({"i1": 18, "i2": 18, "i3": 17, "i4": 18, "i5": 19, "ii2Level": "2.1", "ii3Count": 3})

results, _tok = [], {}
state = {}   # dữ liệu dùng chung giữa các giai đoạn


# ── tiện ích ─────────────────────────────────────────────────────────────
def wait_backend(seconds=180):
    """BE có thể tự khởi động lại (devtools) giữa chừng: chờ tới khi đăng nhập được."""
    import time
    end = time.time() + seconds
    while time.time() < end:
        try:
            req = urllib.request.Request(BE + "/auth/token", data=json.dumps({"personalId": "superadmin", "password": PW["superadmin"]}).encode(),
                                         headers={"Content-Type": "application/json"})
            urllib.request.urlopen(req, timeout=10)
            return True
        except Exception:
            time.sleep(3)
    return False


def token(pid):
    if pid not in _tok:
        req = urllib.request.Request(BE + "/auth/token", data=json.dumps({"personalId": pid, "password": PW.get(pid, "Password123!")}).encode(),
                                     headers={"Content-Type": "application/json"})
        _tok[pid] = json.loads(urllib.request.urlopen(req, timeout=60).read())["result"]["token"]
    return _tok[pid]


def call(pid, method, path, body=None, _retry=True):
    data = json.dumps(body).encode() if body is not None else (b"" if method in ("POST", "PUT", "PATCH") else None)
    try:
        req = urllib.request.Request(BE + path, method=method, data=data,
                                     headers={"Content-Type": "application/json", "Authorization": "Bearer " + token(pid)})
        return 200, json.loads(urllib.request.urlopen(req, timeout=120).read() or b"{}").get("result")
    except urllib.error.HTTPError as e:
        if e.code == 401 and _retry:            # token cũ sau khi BE khởi động lại
            _tok.clear()
            return call(pid, method, path, body, False)
        try:
            msg = json.loads(e.read()).get("message")
        except Exception:
            msg = ""
        return e.code, msg
    except urllib.error.URLError:
        if _retry and wait_backend():
            _tok.clear()
            return call(pid, method, path, body, False)
        raise


def upload_scan(pid, period_id, dept_id, name):
    b = "----kltn" + uuid.uuid4().hex
    body = (f"--{b}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"{name}\"\r\nContent-Type: application/pdf\r\n\r\n").encode() + PDF + f"\r\n--{b}--\r\n".encode()
    req = urllib.request.Request(f"{BE}{A}/emulation-dossiers/scans?periodId={period_id}&departmentId={dept_id}", method="POST", data=body,
                                 headers={"Content-Type": f"multipart/form-data; boundary={b}", "Authorization": "Bearer " + token(pid)})
    try:
        return 200, json.loads(urllib.request.urlopen(req, timeout=60).read())["result"]
    except urllib.error.HTTPError as e:
        return e.code, e.read()[:200]


def check(tc, name, ok, detail=""):
    results.append((tc, name, bool(ok)))
    print(("PASS " if ok else "FAIL ") + f"[{tc}] {name}" + (f" — {str(detail)[:260]}" if detail not in ("", None) else ""), flush=True)
    return bool(ok)


def ok(tc, name, got, detail=None):
    """Bước happy: mong đợi HTTP 200."""
    code, res = got
    check(tc, name, code == 200, detail if code == 200 and detail is not None else ("" if code == 200 else f"{code} {res}"))
    return res if code == 200 else None


def refused(tc, name, got, expect_text=None):
    """Bước unhappy: mong đợi bị từ chối (khác 200); nếu có expect_text thì thông báo lỗi phải chứa chuỗi đó."""
    code, res = got
    good = code != 200 and (expect_text is None or expect_text.lower() in str(res).lower())
    check(tc, name, good, f"{code} {res}")
    return good


def iso(d):
    return d.strftime("%Y-%m-%dT%H:%M:%S.000Z")


def stage(action, stage_name, target=None):
    body = {"stage": stage_name, "action": action}
    if target: body["targetStage"] = target
    return call("superadmin", "POST", f"{A}/periods/{state['period']}/end-stage-early", body)


def personal_body(rating, titles, sig=SIG, report=None, strengths="[TEST] Hoàn thành tốt nhiệm vụ giảng dạy, NCKH."):
    b = {"periodId": state["period"], "formType": "MAU_01_VIEN_CHUC", "selfRating": rating, "registeredTitles": titles,
         "strengths": strengths, "weaknesses": "[TEST] Thời gian NCKH còn hạn chế.", "remedies": "[TEST] Lập kế hoạch NCKH theo học kỳ."}
    if sig: b["signatureUrl"] = sig
    if report: b["cstdcsReportJson"] = report
    return b


def dept_evals():
    return {e["personalId"]: e for e in call(LEADER, "GET", f"{A}/personal-evaluations/department/{state['dept']}?periodId={state['period']}")[1] or []}


# ── UI (Playwright) ──────────────────────────────────────────────────────
class Ui:
    def __init__(self, pw):
        self.browser = pw.chromium.launch(headless=os.environ.get("HEADED") is None)
        self.ctx, self.page, self.user, self.errors = None, None, None, []

    def login(self, pid):
        if self.user == pid: return self.page
        if self.ctx: self.ctx.close()
        self.ctx = self.browser.new_context(viewport={"width": 1440, "height": 1000}, accept_downloads=True)
        self.page = self.ctx.new_page()
        self.page.on("pageerror", lambda e: self.errors.append(f"{self.user}: {str(e)[:200]}"))
        self.page.goto(FE + "/login")
        self.page.fill("#personalId", pid)
        self.page.fill("#password", PW.get(pid, "Password123!"))
        self.page.click("#login-submit")
        self.page.wait_for_url("**/dashboard**", timeout=60000)
        self.user = pid
        return self.page

    def open(self, pid, path):
        page = self.login(pid)
        page.goto(FE + path)
        page.wait_for_load_state("networkidle")
        page.wait_for_timeout(800)
        return page

    def pick_period(self, page):
        """Chọn đợt [TEST] trong ô chọn đợt (nếu trang có)."""
        native = page.locator("select").filter(has=page.locator("option", has_text=state["year"]))
        if native.count():
            value = native.first.locator("option", has_text=state["year"]).first.get_attribute("value")
            native.first.select_option(value=value); page.wait_for_load_state("networkidle"); page.wait_for_timeout(800)
            return
        box = page.get_by_role("combobox", name="Đợt đánh giá")
        if not box.count() or not box.first.is_visible() or not box.first.is_enabled(): return
        if state["year"] in (box.first.inner_text() or ""): return
        box.first.click(timeout=5000)
        opt = page.get_by_role("option", name=state["year"])
        if opt.count():
            opt.first.click(timeout=5000); page.wait_for_load_state("networkidle"); page.wait_for_timeout(800)
        else:
            page.keyboard.press("Escape")

    def shot(self, name):
        os.makedirs(SHOT_DIR, exist_ok=True)
        self.page.screenshot(path=os.path.join(SHOT_DIR, name + ".png"), full_page=True)

    def has_text(self, page, text, timeout=15000):
        try:
            page.get_by_text(text).first.wait_for(timeout=timeout)
            return True
        except Exception:
            return False

    def close(self):
        if self.ctx: self.ctx.close()
        self.browser.close()


def ui_step(tc, name, fn):
    try:
        res = fn()
        if isinstance(res, tuple):
            check(tc, name, res[0], res[1])
        else:
            check(tc, name, res)
    except Exception as e:
        check(tc, name, False, f"{type(e).__name__}: {str(e).splitlines()[0][:200]}")
        try: state["ui"].shot(f"FAIL_{tc}")
        except Exception: pass


# ══ GĐ0 — Chuẩn bị đợt đánh giá ═════════════════════════════════════════
def phase0(year_arg):
    print("\n══ GĐ0 · Chuẩn bị đợt đánh giá & điểm tháng ══")
    periods = call("superadmin", "GET", f"{A}/periods")[1] or []
    used = {p["academicYear"] for p in periods}
    if year_arg:
        if year_arg in used: sys.exit(f"Năm học {year_arg} đã có đợt (mỗi đợt chỉ chạy được một lần) — chọn năm khác.")
        year = year_arg
    else:
        y = 2090
        while f"{y}-{y + 1}" in used: y += 1
        year = f"{y}-{y + 1}"
    state["year"] = year
    y2 = int(year[5:])
    state["restore_open"] = [p["id"] for p in periods if p["status"] == "OPEN"]

    refused("TC-00a", "Giảng viên không tạo được đợt đánh giá", call("gv_normal", "POST", f"{A}/periods", {
        "academicYear": year, "name": "x", "startDate": iso(dt.datetime(y2, 2, 1)), "ratingDeadline": iso(dt.datetime(y2, 1, 20)),
        "personalDeadline": iso(dt.datetime(y2, 3, 1)), "reviewDeadline": iso(dt.datetime(y2, 4, 1)), "unitDeadline": iso(dt.datetime(y2, 5, 1)),
        "endDate": iso(dt.datetime(y2, 8, 1))}))
    refused("TC-00b", "Mốc thời gian sai thứ tự bị từ chối (hạn cá nhân trước ngày bắt đầu)", call("superadmin", "POST", f"{A}/periods", {
        "academicYear": year, "name": "[TEST] sai mốc", "startDate": iso(dt.datetime(y2, 3, 1)), "ratingDeadline": iso(dt.datetime(y2, 1, 20)),
        "personalDeadline": iso(dt.datetime(y2, 2, 1)), "reviewDeadline": iso(dt.datetime(y2, 4, 1)), "unitDeadline": iso(dt.datetime(y2, 5, 1)),
        "endDate": iso(dt.datetime(y2, 8, 1))}))
    p = ok("TC-00c", f"TC-HC tạo đợt [TEST] {year} (Nháp)", call("superadmin", "POST", f"{A}/periods", {
        "academicYear": year, "name": f"[TEST] E2E đánh giá viên chức {year}", "startDate": iso(dt.datetime(y2, 2, 1)),
        "ratingDeadline": iso(dt.datetime(y2, 1, 20)), "personalDeadline": iso(dt.datetime(y2, 3, 1)), "reviewDeadline": iso(dt.datetime(y2, 4, 1)),
        "unitDeadline": iso(dt.datetime(y2, 5, 1)), "endDate": iso(dt.datetime(y2, 8, 1))}))
    if not p: raise SystemExit("Không tạo được đợt — dừng.")
    state["period"] = p["id"]
    for pid_ in state["restore_open"]:
        call("superadmin", "PATCH", f"{A}/periods/{pid_}/status?status=CLOSED")
    ok("TC-00d", "Phát hành đợt (Nháp → Chuẩn bị)", call("superadmin", "PATCH", f"{A}/periods/{state['period']}/status?status=PREPARING"))
    refused("TC-00e", "Không mở được đợt thứ hai khi đã có đợt đang chuẩn bị/mở",
            call("superadmin", "PATCH", f"{A}/periods/{state['restore_open'][0]}/status?status=OPEN") if state["restore_open"] else (400, "bỏ qua"))
    r = ok("TC-00f", "Mở đợt — GĐ1 Kê khai cá nhân", stage("REOPEN_STAGE", "STAGE_1_INDIVIDUAL"))
    if r: check("TC-00f", "Đợt ở trạng thái OPEN, giai đoạn STAGE_1", r["status"] == "OPEN" and r.get("activeStage") == "STAGE_1_INDIVIDUAL", f"{r['status']} {r.get('activeStage')}")

    me = call(LEADER, "GET", "/users/my-info")[1]
    state["dept"] = me.get("departmentId") or (me.get("department") or {}).get("id")
    everyone = CSTDCS_PEOPLE + LDTT_PEOPLE + HTNV_PEOPLE + ["gv_normal", "gv_dangvien"]
    state["uid"] = {u: call("superadmin", "GET", f"/users/by-personal-id/{u}")[1]["id"] for u in everyone}

    # điểm xếp loại tháng T8/(năm 1) → T6/(năm 2); T7 hệ thống tạm tính A
    months = [(m, y2 - 1) for m in range(8, 13)] + [(m, y2) for m in range(1, 7)]
    bad = []
    for u in everyone:
        for m, yy in months:
            c, msg = call("superadmin", "POST", f"{A}/monthly-ratings", {"userId": state["uid"][u], "periodId": state["period"], "month": m, "year": yy, "rating": "A"})
            if c != 200: bad.append(f"{u} {m}/{yy}: {msg}")
    check("TC-00g", f"TC-HC nạp 11 tháng điểm A cho {len(everyone)} viên chức", not bad, "; ".join(bad[:3]))
    refused("TC-00h", "Giảng viên không nạp được điểm tháng", call("gv_normal", "POST", f"{A}/monthly-ratings",
            {"userId": state["uid"]["gv_normal"], "periodId": state["period"], "month": 8, "year": y2 - 1, "rating": "D"}))


# ══ GĐ1 — Cá nhân tự đánh giá ═══════════════════════════════════════════
def phase1():
    print("\n══ GĐ1 · Cá nhân kê khai & nộp hồ sơ tự đánh giá (Mẫu 01) ══")
    P = f"{A}/personal-evaluations"
    e = call("gv_normal", "GET", f"{A}/evaluation/eligibility/me?periodId={state['period']}")
    ok("TC-01a", "Viên chức xem điều kiện thi đua của mình", e,
       json.dumps({k: (e[1] or {}).get(k) for k in ("eligibleLdtt", "workingMonths")}, ensure_ascii=False) if e[0] == 200 and isinstance(e[1], dict) else None)
    ok("TC-01b", "gv_normal lưu nháp hồ sơ", call("gv_normal", "POST", f"{P}/draft", personal_body(HTT, [LDTT], sig=None)))
    refused("TC-01c", "Nộp hồ sơ khi chưa ký bị từ chối", call("gv_normal", "POST", f"{P}/submit", personal_body(HTT, [LDTT], sig=None)), "chữ ký")
    refused("TC-01d", "Đăng ký CSTĐCS thiếu Báo cáo thành tích (Mẫu 6) bị từ chối",
            call("gv_dangvien", "POST", f"{P}/submit", personal_body(HTXS, [LDTT, CSTDCS])), "mẫu số 6")
    ev = ok("TC-01e", "gv_normal nộp hồ sơ (Hoàn thành tốt, đăng ký LĐTT)", call("gv_normal", "POST", f"{P}/submit", personal_body(HTT, [LDTT])))
    if ev: check("TC-01e", "Trạng thái hồ sơ = SUBMITTED", ev.get("status") == "SUBMITTED", ev.get("status"))
    ok("TC-01f", "gv_dangvien nộp hồ sơ (HTXS, LĐTT + CSTĐCS, có Mẫu 6)",
       call("gv_dangvien", "POST", f"{P}/submit", personal_body(HTXS, [LDTT, CSTDCS], report=MAU06)))
    refused("TC-01g", "Sửa hồ sơ đã nộp bị từ chối", call("gv_normal", "POST", f"{P}/draft", personal_body(HTXS, [LDTT])), "đã nộp")
    refused("TC-01h", "Viên chức không xem được hồ sơ người khác", call("gv_cntt_01", "GET", f"{P}/{ev['id']}") if ev else (400, ""))

    bad = []
    for u in CSTDCS_PEOPLE:
        c, m = call(u, "POST", f"{P}/submit", personal_body(HTXS, [LDTT, CSTDCS], report=MAU06))
        if c != 200: bad.append(f"{u}: {m}")
    for u in LDTT_PEOPLE:
        c, m = call(u, "POST", f"{P}/submit", personal_body(HTT, [LDTT]))
        if c != 200: bad.append(f"{u}: {m}")
    for u in HTNV_PEOPLE:
        c, m = call(u, "POST", f"{P}/submit", personal_body(HTNV, []))
        if c != 200: bad.append(f"{u}: {m}")
    check("TC-01i", f"{len(CSTDCS_PEOPLE + LDTT_PEOPLE + HTNV_PEOPLE)} viên chức còn lại của khoa nộp hồ sơ", not bad, "; ".join(bad[:3]))

    ui = state["ui"]
    def my_dossier():
        page = ui.open("gv_normal", "/evaluation/my-dossier")
        ui.pick_period(page)
        ui.shot("01_my_dossier_submitted")
        body = page.locator("body").inner_text()
        return ("Đã nộp" in body or "đã nộp" in body), "trang Hồ sơ của tôi hiển thị trạng thái đã nộp"
    ui_step("TC-01j", "UI: viên chức thấy hồ sơ ở trạng thái Đã nộp", my_dossier)


# ══ GĐ2 — Chi bộ nhận xét · Trưởng đơn vị duyệt / trả về ═════════════════
def phase2():
    print("\n══ GĐ2 · Chi bộ nhận xét & Trưởng đơn vị duyệt hồ sơ ══")
    P = f"{A}/personal-evaluations"
    ok("TC-02a", "TC-HC kết thúc GĐ1 (chốt hạn nộp cá nhân)", stage("END_STAGE", "STAGE_1_INDIVIDUAL"))
    refused("TC-02a", "Hết GĐ1: hồ sơ đã nộp không sửa được, người chưa nộp không nộp muộn được",
            call("gv_cntt_01", "POST", f"{P}/draft", personal_body(HTT, [LDTT])))
    ev = dept_evals()
    state["ev"] = ev
    review = {"politicalIdeology": "[TEST] Lập trường vững vàng", "ethicsLifestyle": "[TEST] Gương mẫu", "disciplineAwareness": "[TEST] Tốt",
              "workStyle": "[TEST] Khoa học", "leadershipAssessment": "[TEST] Tốt", "dutyAssessment": "[TEST] Hoàn thành tốt",
              "weaknesses": "[TEST] Không", "signatureUrl": SIG}
    refused("TC-02b", "Giảng viên không được nhận xét chi bộ", call("gv_normal", "POST", f"{P}/party-review", {**review, "evaluationId": ev["gv_dangvien"]["id"]}))
    refused("TC-02c", "Nhận xét chi bộ cho người không phải đảng viên bị từ chối",
            call(PARTY_SEC, "POST", f"{P}/party-review", {**review, "evaluationId": ev["gv_normal"]["id"]}))
    # Mẫu 03: chi bộ chỉ nhận xét viên chức QUẢN LÝ là đảng viên; bí thư không tự nhận xét mình
    managers = [u for u, e in ev.items() if e.get("isPartyMember") and e.get("isManager") and u != PARTY_SEC]
    plain = next((u for u, e in ev.items() if e.get("isPartyMember") and not e.get("isManager") and u != PARTY_SEC), None)
    if plain:
        refused("TC-02c2", f"Đảng viên không giữ chức quản lý ({plain}) không thuộc diện chi bộ nhận xét",
                call(PARTY_SEC, "POST", f"{P}/party-review", {**review, "evaluationId": ev[plain]["id"]}), "quản lý")
    if managers:
        refused("TC-02d", "Nhận xét chi bộ thiếu chữ ký bị từ chối",
                call(PARTY_SEC, "POST", f"{P}/party-review", {**review, "signatureUrl": None, "evaluationId": ev[managers[0]]["id"]}), "chữ ký")
        refused("TC-02e", "Nhận xét chi bộ thiếu mục bắt buộc bị từ chối",
                call(PARTY_SEC, "POST", f"{P}/party-review", {**review, "politicalIdeology": "", "evaluationId": ev[managers[0]]["id"]}))
    bad = [f"{u}: {m}" for u in managers for c, m in [call(PARTY_SEC, "POST", f"{P}/party-review", {**review, "evaluationId": ev[u]["id"]})] if c != 200]
    check("TC-02f", f"Bí thư chi bộ nhận xét {len(managers)} viên chức quản lý là đảng viên", managers and not bad, "; ".join(bad[:3]) or ", ".join(managers))
    st = dept_evals()
    check("TC-02f", "Hồ sơ đã nhận xét chuyển PARTY_REVIEWED", all(st[u].get("status") == "PARTY_REVIEWED" for u in managers),
          {u: st[u].get("status") for u in managers})

    refused("TC-02g", "Giảng viên không trả về được hồ sơ", call("gv_cntt_01", "POST", f"{P}/{ev['gv_normal']['id']}/return?reason=x"))
    refused("TC-02h", "Trả về không ghi lý do bị từ chối", call(LEADER, "POST", f"{P}/{ev['gv_normal']['id']}/return?reason=%20"))
    r = ok("TC-02i", "Trưởng khoa trả về hồ sơ gv_normal kèm lý do",
           call(LEADER, "POST", f"{P}/{ev['gv_normal']['id']}/return?reason=%5BTEST%5D%20B%E1%BB%95%20sung%20minh%20ch%E1%BB%A9ng"))
    if r: check("TC-02i", "Trạng thái = RETURNED", r.get("status") == "RETURNED", r.get("status"))

    ui = state["ui"]
    def returned_banner():
        page = ui.open("gv_normal", "/evaluation/my-dossier")
        ui.pick_period(page)
        ui.shot("02_returned_banner")
        return ui.has_text(page, "Bổ sung minh chứng"), "hiển thị lý do trả về"
    ui_step("TC-02j", "UI: viên chức thấy lý do hồ sơ bị trả về", returned_banner)

    ok("TC-02k", "gv_normal sửa và nộp lại trong hạn duyệt", call("gv_normal", "POST", f"{P}/submit",
       personal_body(HTT, [LDTT], strengths="[TEST] Đã bổ sung minh chứng giờ giảng.")))
    refused("TC-02l", "Giảng viên không duyệt được hồ sơ", call("gv_cntt_01", "POST", f"{P}/{ev['gv_normal']['id']}/approve"))
    ids = [e["id"] for e in dept_evals().values() if e.get("status") in ("SUBMITTED", "PARTY_REVIEWED")]
    r = ok("TC-02m", f"Trưởng khoa duyệt hàng loạt {len(ids)} hồ sơ", call(LEADER, "POST", f"{P}/approve-batch", ids))
    if r is not None: print("     kết quả duyệt:", json.dumps(r, ensure_ascii=False)[:300])
    ev = dept_evals()
    left = [u for u, e in ev.items() if e.get("status") != "UNIT_APPROVED"]
    check("TC-02n", "Mọi hồ sơ đã nộp ở trạng thái UNIT_APPROVED", not left, ", ".join(f"{u}={ev[u].get('status')}" for u in left))
    state["ev"] = ev

    def leader_list():
        page = ui.open(LEADER, "/unit/staff-evaluations")
        ui.pick_period(page)
        import re
        page.get_by_role("tab", name=re.compile(r"^Đã duyệt \(\d+\)")).click(timeout=10000)
        page.wait_for_timeout(800)
        ui.shot("02_unit_staff_evaluations")
        return ui.has_text(page, "Nguyễn Văn Thường"), "danh sách hồ sơ đơn vị có gv_normal"
    ui_step("TC-02o", "UI: Trưởng khoa xem danh sách hồ sơ của đơn vị", leader_list)


# ══ GĐ3 — Họp bình xét đơn vị · Mẫu 07 · Hồ sơ thi đua ═══════════════════
def phase3():
    print("\n══ GĐ3 · Họp bình xét đơn vị, đánh giá đơn vị (Mẫu 07), nộp hồ sơ thi đua ══")
    stage("END_STAGE", "STAGE_2_PARTY_REVIEW")
    ev, dept, per = state["ev"], state["dept"], state["period"]
    P, U = f"{A}/personal-evaluations", f"{A}/voting"
    refused("TC-03a", "Sau khi chốt danh sách: không duyệt/trả về được nữa",
            call(LEADER, "POST", f"{P}/{ev['gv_normal']['id']}/return?reason=x"))
    pre = ok("TC-03b", "Tổng hợp sơ bộ điều kiện của đơn vị", call(LEADER, "GET", f"{A}/unit-evaluations/precheck-summary?periodId={per}&departmentId={dept}"))
    if pre: print("     precheck:", {k: pre.get(k) for k in ("totalStaff", "submittedStaffCount", "eligibleLdttCount", "cstdcsQuota")})
    members = (pre or {}).get("totalStaff") or 30
    attendees = max(len(ev) + 1, members * 3 // 4)
    attendees = min(attendees, members)
    state["attendees"] = attendees

    refused("TC-03c", "Không mở được vòng 2 (bầu CSTĐCS) trước vòng 1",
            call(SECRETARY, "POST", f"{U}/unit-sessions/paper", {"periodId": per, "departmentId": dept, "kind": "UNIT_CSTDCS",
                                                                    "attendeeCount": attendees, "agreeVotes": {}, "presentEvaluationIds": []}))
    refused("TC-03d", "Nhận xét lãnh đạo trước khi họp xong bị từ chối", call(LEADER, "PUT", f"{A}/emulation-dossiers/leader-comments",
            {"periodId": per, "departmentId": dept, "evaluationIds": [ev["gv_normal"]["id"]], "comment": "[TEST]"}))
    votes = {e["id"]: attendees for e in ev.values()}
    votes[ev[DISAGREED]["id"]] = attendees // 3
    refused("TC-03e", "Phiếu giấy: số phiếu đồng ý vượt số người dự họp bị từ chối",
            call(SECRETARY, "POST", f"{U}/unit-sessions/paper", {"periodId": per, "departmentId": dept, "kind": "UNIT_RATING", "attendeeCount": attendees,
                                                                    "agreeVotes": {**votes, ev["gv_normal"]["id"]: attendees + 5}, "presentEvaluationIds": []}))
    r1 = ok("TC-03f", f"Vòng 1 (phiếu giấy, {attendees} người dự): biểu quyết mức tự xếp loại",
            call(SECRETARY, "POST", f"{U}/unit-sessions/paper", {"periodId": per, "departmentId": dept, "kind": "UNIT_RATING",
                                                                    "attendeeCount": attendees, "agreeVotes": votes, "presentEvaluationIds": []}))
    if r1:
        c = {x["nomineeId"]: x for x in r1["candidates"]}
        check("TC-03f", f"{DISAGREED} không được tập thể đồng ý (≤ 50%)", c.get(DISAGREED, {}).get("isPassed") is False, c.get(DISAGREED, {}).get("voteRatio"))
        check("TC-03f", "gv_normal được đồng ý (> 50%)", c.get("gv_normal", {}).get("isPassed") is True)
    refused("TC-03g", "Còn người chờ xếp loại lại thì không mở được vòng 2",
            call(SECRETARY, "POST", f"{U}/unit-sessions/paper", {"periodId": per, "departmentId": dept, "kind": "UNIT_CSTDCS",
                                                                    "attendeeCount": attendees, "agreeVotes": {}, "presentEvaluationIds": []}))
    refused("TC-03h", "Hạ mức xếp loại không ghi lý do bị từ chối",
            call(SECRETARY, "PUT", f"{U}/unit-ratings/{ev[DISAGREED]['id']}", {"rating": HTNV, "note": " "}))
    refused("TC-03i", "Không xếp loại lại người đã được đồng ý",
            call(SECRETARY, "PUT", f"{U}/unit-ratings/{ev['gv_normal']['id']}", {"rating": HTNV, "note": "x"}))
    ok("TC-03j", f"Đơn vị xếp loại lại {DISAGREED} xuống HTNV có lý do",
       call(SECRETARY, "PUT", f"{U}/unit-ratings/{ev[DISAGREED]['id']}", {"rating": HTNV, "note": "[TEST] Chưa đạt định mức giờ chuẩn"}))

    prev = ok("TC-03k", "Xem trước danh sách ứng viên CSTĐCS vòng 2", call(SECRETARY, "GET", f"{U}/unit-sessions/cstdcs-preview?periodId={per}&departmentId={dept}"))
    cands = [x for x in (prev or []) if x.get("eligible", x.get("ok", True))]
    print("     ứng viên:", [(x.get("fullName") or x.get("name"), x.get("eligible")) for x in (prev or [])])
    # phân phiếu giảm dần, không bằng nhau: tất cả > 50% trừ người cuối → người vượt chỉ tiêu nhưng > 50% vào nhóm B
    ids = [x["evaluationId"] for x in cands]
    v2 = {}
    for i, eid in enumerate(ids):
        v2[eid] = attendees - i if i < len(ids) - 1 else attendees // 3
    r2 = ok("TC-03l", f"Vòng 2 (phiếu giấy): bầu CSTĐCS cho {len(ids)} ứng viên",
            call(SECRETARY, "POST", f"{U}/unit-sessions/paper", {"periodId": per, "departmentId": dept, "kind": "UNIT_CSTDCS",
                                                                    "attendeeCount": attendees, "agreeVotes": v2, "presentEvaluationIds": []}))
    if r2:
        elected = [x["nomineeId"] for x in r2["candidates"] if x["isPassed"]]
        over = [x["nomineeId"] for x in r2["candidates"] if not x["isPassed"] and float(x.get("voteRatio") or 0) > 50]
        state["groupA"], state["groupB"] = elected, over
        check("TC-03l", "Số người trúng không vượt chỉ tiêu 15% LĐTT", "Chỉ tiêu CSTĐCS" in (r2.get("note") or ""), r2.get("note"))
        print(f"     trúng CSTĐCS (nhóm A): {elected}; đạt > 50% nhưng trượt suất (nhóm B): {over}")
    refused("TC-03m", "Họp đã kết thúc: không mở lại vòng / xếp loại lại được",
            call(SECRETARY, "PUT", f"{U}/unit-ratings/{ev[DISAGREED]['id']}", {"rating": HTT, "note": "x"}))

    ev = dept_evals(); state["ev"] = ev
    leader_uid = state["uid"][LEADER]
    targets = [e["id"] for u, e in ev.items() if e.get("userId") != leader_uid]
    refused("TC-03n", "Nhận xét lãnh đạo rỗng bị từ chối", call(LEADER, "PUT", f"{A}/emulation-dossiers/leader-comments",
            {"periodId": per, "departmentId": dept, "evaluationIds": targets, "comment": "  "}))
    refused("TC-03o", "Thư ký không được ghi nhận xét lãnh đạo", call(SECRETARY, "PUT", f"{A}/emulation-dossiers/leader-comments",
            {"periodId": per, "departmentId": dept, "evaluationIds": targets, "comment": "x"}))
    ok("TC-03p", f"Trưởng khoa nhận xét {len(targets)} viên chức (mục III Mẫu 01)", call(LEADER, "PUT", f"{A}/emulation-dossiers/leader-comments",
       {"periodId": per, "departmentId": dept, "evaluationIds": targets, "comment": "[TEST] Hoàn thành tốt nhiệm vụ được giao."}))

    unit = {"periodId": per, "departmentId": dept, "workReportSummary": "[TEST] Báo cáo tổng kết năm học", "totalSelfScore": 92.0,
            "proposedRating": HTT, "meetingMinutesSummary": "[TEST] Biên bản", "meetingDate": iso(dt.datetime.now()),
            "attendeeCount": attendees, "totalStaffCount": members, "voteRatio": 95.0}
    refused("TC-03q", "Mẫu 07 thiếu điểm tiêu chí bị từ chối", call(LEADER, "POST", f"{A}/unit-evaluations/submit", {**unit, "criteriaScoresJson": json.dumps({"i1": 30})}))
    refused("TC-03r", "Thư ký không nộp chính thức Mẫu 07", call(SECRETARY, "POST", f"{A}/unit-evaluations/submit", {**unit, "criteriaScoresJson": UNIT_CRITERIA}))
    u = ok("TC-03s", "Trưởng khoa nộp đánh giá đơn vị (Mẫu 07)", call(LEADER, "POST", f"{A}/unit-evaluations/submit", {**unit, "criteriaScoresJson": UNIT_CRITERIA}))
    if u: print("     Mẫu 07:", {k: u.get(k) for k in ("status", "proposedRating", "isRatingCapped", "capReason")})

    # hồ sơ thi đua đơn vị: thông tin cuộc họp → thư ký ký biên bản → file Mẫu 1/2/3 → nộp
    sec_uid = state["uid"][SECRETARY]
    meeting = {"meetingLocation": "[TEST] Phòng họp Khoa CNTT", "meetingEndTime": "11:00", "meetingAgreeCount": str(attendees - 1)}
    dossier = {"periodId": per, "departmentId": dept, "proposalNumber": "[TEST]-01/TTr-CNTT", "proposalDate": iso(dt.datetime.now()),
               "meetingMinutesNumber": "[TEST]-01/BB-CNTT", "meetingDate": iso(dt.datetime.now()), "attendeeCount": attendees,
               "absentCount": max(0, members - attendees), "meetingSecretaryId": sec_uid, "unitTitleProposed": None,
               "collectiveReportJson": json.dumps(meeting, ensure_ascii=False)}
    d = ok("TC-03t", "Lưu nháp hồ sơ thi đua đơn vị", call(SECRETARY, "POST", f"{A}/emulation-dossiers/draft", dossier))
    refused("TC-03u", "Nộp khi thư ký chưa ký biên bản / thiếu file bị từ chối", call(LEADER, "POST", f"{A}/emulation-dossiers/submit", dossier), "còn thiếu")
    ok("TC-03v", "Gửi yêu cầu thư ký ký biên bản", call(SECRETARY, "POST", f"{A}/emulation-dossiers/minutes/request?periodId={per}&departmentId={dept}"))
    if d:
        state["dossier"] = d["id"]
        refused("TC-03w", "Người không phải thư ký cuộc họp không ký được biên bản", call("gv_normal", "POST", f"{A}/emulation-dossiers/{d['id']}/minutes/sign", {}))
        refused("TC-03x", "Thư ký báo sai biên bản phải ghi nội dung", call(SECRETARY, "POST", f"{A}/emulation-dossiers/{d['id']}/minutes/reject", {"reason": " "}))
        m = ok("TC-03y", "Thư ký cuộc họp ký biên bản", call(SECRETARY, "POST", f"{A}/emulation-dossiers/{d['id']}/minutes/sign", {"signatureDataUrl": SIG}))
        if m: check("TC-03y", "Biên bản ở trạng thái đã ký", m.get("signed") is True)
    keys = {}
    for field, name in (("scannedProposalUrl", "to-trinh.pdf"), ("scannedMinutesUrl", "bien-ban.pdf"), ("scannedSummaryListUrl", "bang-tong-hop.pdf")):
        c, res = upload_scan(SECRETARY, per, dept, name)
        if c == 200: keys[field] = res["objectKey"]
    check("TC-03z", "Tải lên file Tờ trình / Biên bản / Bảng tổng hợp", len(keys) == 3, keys)
    refused("TC-03z1", "Đường dẫn file tự nhập (không qua hệ thống) bị từ chối", call(LEADER, "POST", f"{A}/emulation-dossiers/submit",
            {**dossier, **keys, "scannedProposalUrl": "https://example.invalid/fake.pdf"}))
    refused("TC-03z2", "Thư ký không được nộp hồ sơ thi đua", call(SECRETARY, "POST", f"{A}/emulation-dossiers/submit", {**dossier, **keys}))
    state["dossier_req"] = {**dossier, **keys}
    s = ok("TC-03z3", "Trưởng khoa ký duyệt & nộp hồ sơ thi đua đơn vị", call(LEADER, "POST", f"{A}/emulation-dossiers/submit", state["dossier_req"]))
    if s:
        state["dossier"] = s["id"]
        check("TC-03z3", "Hồ sơ đơn vị ở trạng thái chờ thẩm định", s.get("status") in ("SUBMITTED", "PENDING_COUNCIL_EXCEPTION"), s.get("status"))
        print("     đề cử:", sum(1 for n in s.get("nominations", []) if n.get("isRecommended") and "LDTT" in (n.get("awardTitle") or "")), "LĐTT,",
              sum(1 for n in s.get("nominations", []) if n.get("isRecommended") and "CSTDCS" in (n.get("awardTitle") or "")), "CSTĐCS")
    refused("TC-03z4", "Hồ sơ đã nộp: không nộp lại được", call(LEADER, "POST", f"{A}/emulation-dossiers/submit", state["dossier_req"]))

    ui = state["ui"]
    def proposal_page():
        page = ui.open(LEADER, "/unit/emulation-proposal?tab=submit")
        ui.pick_period(page)
        ui.shot("03_unit_emulation_proposal")
        body = page.locator("body").inner_text()
        return ("Đã nộp" in body or "Chờ thẩm định" in body or "chờ" in body.lower()), "trang Đề nghị khen thưởng hiển thị hồ sơ đã nộp"
    ui_step("TC-03z5", "UI: Trưởng khoa thấy hồ sơ thi đua đã nộp", proposal_page)


# ══ GĐ4 — Vòng Trường: thẩm định · Hội đồng trường ═══════════════════════
def phase4():
    print("\n══ GĐ4 · Vòng Trường — TC-HC thẩm định, Hội đồng TĐKT trường bầu nhóm B ══")
    stage("END_STAGE", "STAGE_3_UNIT_MEETING")
    per, did = state["period"], state.get("dossier")
    C = f"{A}/council"
    if not did:
        check("TC-04", "Có hồ sơ đơn vị để thẩm định", False, "GĐ3 chưa nộp được hồ sơ"); return
    refused("TC-04a", "Trưởng khoa không truy cập được màn thẩm định của Trường", call(LEADER, "GET", f"{C}/dossiers/{did}/people"))
    refused("TC-04b", "Trưởng khoa không xem được tổng hợp thẩm định toàn trường", call(LEADER, "GET", f"{C}/appraisal-summary?periodId={per}"))
    s = ok("TC-04c", "TC-HC xem tổng hợp thẩm định", call(TCHC, "GET", f"{C}/appraisal-summary?periodId={per}"))
    if s: print("     tổng hợp:", {k: s.get(k) for k in ("totalDepartments", "totalDossiersSubmitted", "schoolCstdcsCeiling", "totalCstdcsNominatedAllSchool")})
    people = ok("TC-04d", "TC-HC mở hồ sơ từng cá nhân của khoa", call(TCHC, "GET", f"{C}/dossiers/{did}/people"))
    rows = (people or {}).get("rows", [])
    if people:
        print("     nhóm CSTĐCS:", {r["personalId"]: r.get("cstdcsGroup") for r in rows if r.get("cstdcsGroup")})
        bad = [r["personalId"] for r in rows if (r.get("ldtt") or r.get("cstdcsGroup") == "A") and not (r["cstdcsCheck"] if r.get("cstdcsGroup") == "A" else r["ldttCheck"])["eligible"]]
        check("TC-04d", "Mọi người được đề nghị đều đạt tiêu chuẩn tự kiểm tra", not bad, bad)
    m = ok("TC-04e", "Danh sách việc còn thiếu trước khi Thông qua", call(TCHC, "GET", f"{C}/dossiers/{did}/missing"))
    if m is not None: check("TC-04e", "Có liệt kê việc còn thiếu (chưa xem CSTĐCS / mục IV / Mẫu 07)", len(m) > 0, m)
    refused("TC-04f", "Thông qua khi còn thiếu bị từ chối", call(TCHC, "POST", f"{C}/dossiers/conclude", {"dossierId": did, "approve": True}), "chưa thông qua")
    refused("TC-04g", "Không mở được họp Hội đồng trường khi còn hồ sơ chưa thẩm định", call(TCHC, "POST", f"{A}/voting/school-sessions",
            {"periodId": per, "kind": "SCHOOL_CSTDCS", "durationMinutes": 30, "attendeeCount": 1}), "chưa thẩm định")

    # Trả về cả khoa → đơn vị nộp lại
    refused("TC-04h", "Trả về không ghi lý do bị từ chối", call(TCHC, "POST", f"{C}/dossiers/conclude", {"dossierId": did, "approve": False, "reason": " "}))
    r = ok("TC-04i", "TC-HC trả về hồ sơ khoa kèm lý do", call(TCHC, "POST", f"{C}/dossiers/conclude", {"dossierId": did, "approve": False, "reason": "[TEST] Bổ sung bảng tổng hợp"}))
    if r: check("TC-04i", "Hồ sơ đơn vị = RETURNED", r.get("status") == "RETURNED", r)
    refused("TC-04j", "Hồ sơ đã trả về: Trường không chấm/ghi mục IV được", call(TCHC, "PUT", f"{C}/school-review",
            {"dossierId": did, "evaluationIds": [rows[0]["evaluationId"]] if rows else [], "comment": "x"}))
    refused("TC-04k1", "Quá hạn đơn vị: khoa chưa nộp lại được khi TC-HC chưa mở lại GĐ3",
            call(LEADER, "POST", f"{A}/emulation-dossiers/submit", state["dossier_req"]), "quá hạn")
    ok("TC-04k2", "TC-HC mở lại GĐ3 cho khoa nộp lại", stage("REOPEN_STAGE", "STAGE_3_UNIT_MEETING"))
    s2 = ok("TC-04k", "Khoa sửa & nộp lại hồ sơ bị trả về", call(LEADER, "POST", f"{A}/emulation-dossiers/submit", state["dossier_req"]))
    ok("TC-04k3", "TC-HC kết thúc lại GĐ3 → GĐ4 thẩm định", stage("END_STAGE", "STAGE_3_UNIT_MEETING"))
    if s2: check("TC-04k", "Hồ sơ quay lại chờ thẩm định", s2.get("status") in ("SUBMITTED", "PENDING_COUNCIL_EXCEPTION"), s2.get("status"))

    # Thẩm định từng cá nhân + tập thể
    people = call(TCHC, "GET", f"{C}/dossiers/{did}/people")[1] or {}
    rows = people.get("rows", [])
    ids = [r["evaluationId"] for r in rows]
    a_rows = [r for r in rows if r.get("cstdcsGroup") == "A"]
    bad = [r["personalId"] for r in a_rows if call(TCHC, "PUT", f"{C}/school-review/reviewed", {"dossierId": did, "evaluationId": r["evaluationId"], "reviewed": True})[0] != 200]
    check("TC-04l", f"Đánh dấu đã xem hồ sơ CSTĐCS nhóm A ({len(a_rows)} người)", a_rows and not bad, bad)
    some = next((r for r in rows if r.get("unitRating") == HTT), rows[0] if rows else None)
    if some:
        refused("TC-04m", "Xếp loại khác mức đơn vị mà không ghi lý do bị từ chối", call(TCHC, "PUT", f"{C}/school-review",
                {"dossierId": did, "evaluationIds": [some["evaluationId"]], "rating": HTNV}), "lý do")
    refused("TC-04n", "Nhận xét quá 2000 ký tự bị từ chối", call(TCHC, "PUT", f"{C}/school-review", {"dossierId": did, "evaluationIds": ids, "comment": "x" * 2001}))
    refused("TC-04o", "Ghi mục IV cho hồ sơ không thuộc đơn vị bị từ chối", call(TCHC, "PUT", f"{C}/school-review", {"dossierId": did, "evaluationIds": ["khong-ton-tai"], "comment": "x"}))
    ok("TC-04p", f"Ghi mục IV (nhận xét của Nhà trường) cho {len(ids)} người", call(TCHC, "PUT", f"{C}/school-review",
       {"dossierId": did, "evaluationIds": ids, "comment": "[TEST] Nhà trường thống nhất với kết quả bình xét của đơn vị."}))
    col = call(TCHC, "GET", f"{C}/dossiers/{did}/collective")[1] or {}
    proposed = col.get("proposedRating") or HTT
    title = col.get("unitTitleProposed") or "NONE"
    refused("TC-04q", "Điểm Nhà trường cho Mẫu 07 ngoài 0–20 bị từ chối", call(TCHC, "PUT", f"{C}/dossiers/collective",
            {"dossierId": did, "schoolCriteriaJson": json.dumps({"i1": 25, "i2": 18, "i3": 17, "i4": 18, "i5": 19, "ii2Level": "2.1", "ii3Count": 3}),
             "rating": proposed, "title": title}), "0 đến 20")
    refused("TC-04r", "Đổi xếp loại đơn vị không ghi lý do bị từ chối", call(TCHC, "PUT", f"{C}/dossiers/collective",
            {"dossierId": did, "schoolCriteriaJson": UNIT_CRITERIA, "rating": HTXS if proposed != HTXS else HTT, "title": title}), "lý do")
    refused("TC-04s", "Danh hiệu tập thể khác đề nghị mà không ghi lý do bị từ chối", call(TCHC, "PUT", f"{C}/dossiers/collective",
            {"dossierId": did, "schoolCriteriaJson": UNIT_CRITERIA, "rating": proposed, "title": "TITLE_LDXS_TT" if title != "TITLE_LDXS_TT" else "NONE"}), "lý do")
    ok("TC-04t", "TC-HC chấm Mẫu 07 & chốt xếp loại + danh hiệu tập thể", call(TCHC, "PUT", f"{C}/dossiers/collective",
       {"dossierId": did, "schoolCriteriaJson": UNIT_CRITERIA, "rating": proposed, "title": title}))
    m = call(TCHC, "GET", f"{C}/dossiers/{did}/missing")[1]
    check("TC-04u", "Không còn việc thiếu trước khi Thông qua", m == [], m)
    r = ok("TC-04v", "TC-HC Thông qua hồ sơ khoa", call(TCHC, "POST", f"{C}/dossiers/conclude", {"dossierId": did, "approve": True}))
    if r: check("TC-04v", "Hồ sơ đơn vị = COUNCIL_APPROVED", r.get("status") == "COUNCIL_APPROVED", r)
    refused("TC-04w", "Hồ sơ đã Thông qua: không sửa thẩm định được", call(TCHC, "PUT", f"{C}/school-review", {"dossierId": did, "evaluationIds": ids[:1], "comment": "y"}))

    # Hội đồng TĐKT trường: nhóm B, suất thêm tới 20% LĐTT toàn trường
    pool = ok("TC-04x", "Xem nhóm B & số suất CSTĐCS thêm của Trường", call(TCHC, "GET", f"{C}/school-vote/pool?periodId={per}"))
    if pool:
        print("     pool:", {k: pool.get(k) for k in ("ready", "ldtt", "ceiling", "groupA", "slots")}, "ứng viên:", [c["personalId"] for c in pool.get("candidates", [])])
        check("TC-04x", "Trần 20% = floor(20% × LĐTT toàn trường), suất = trần − nhóm A",
              pool["ceiling"] == pool["ldtt"] * 20 // 100 and pool["slots"] == max(0, pool["ceiling"] - pool["groupA"]), pool)
    state["pool"] = pool
    if pool and pool["slots"] > 0 and pool["candidates"]:
        refused("TC-04y", "Số thành viên HĐ dự họp ngoài giới hạn bị từ chối", call(TCHC, "POST", f"{A}/voting/school-sessions",
                {"periodId": per, "kind": "SCHOOL_CSTDCS", "durationMinutes": 30, "attendeeCount": 999}))
        refused("TC-04z", "Mở vòng bầu lại khi chưa có vòng chính bị từ chối", call(TCHC, "POST", f"{A}/voting/school-sessions",
                {"periodId": per, "kind": "SCHOOL_CSTDCS_TIE", "durationMinutes": 30, "attendeeCount": 1}))
        sess = ok("TC-04z1", "Mở vòng bỏ phiếu điện tử Hội đồng trường (nhóm B)", call(TCHC, "POST", f"{A}/voting/school-sessions",
                  {"periodId": per, "kind": "SCHOOL_CSTDCS", "durationMinutes": 30, "attendeeCount": 2}))
        if sess:
            sid = sess["id"]
            agree_all = {"votes": [{"candidateId": c["id"], "voteChoice": "AGREE"} for c in sess["candidates"]]}
            refused("TC-04z2", "Người ngoài Hội đồng trường không bỏ phiếu được", call(LEADER, "POST", f"{A}/voting/sessions/{sid}/vote", agree_all), "hội đồng")
            mine = call(TCHC, "GET", f"{A}/voting/sessions/{sid}")[1] or {}
            check("TC-04z3", "Thành viên HĐ là quản lý cùng khoa ứng viên (hoidong_truong) bị miễn trừ bỏ phiếu",
                  mine.get("candidates") and all(c.get("isRecused") for c in mine["candidates"]),
                  [(c.get("nomineeId"), c.get("isRecused")) for c in mine.get("candidates", [])])
            ok("TC-04z4", "Chủ tịch HĐ trường (superadmin) bỏ phiếu đồng ý cả 2 ứng viên", call(CHAIR, "POST", f"{A}/voting/sessions/{sid}/vote", agree_all))
            refused("TC-04z5", "Bỏ phiếu hai lần bị từ chối", call(CHAIR, "POST", f"{A}/voting/sessions/{sid}/vote", agree_all), "lần hai")
            closed = ok("TC-04z6", "Đóng vòng bỏ phiếu Hội đồng trường", call(TCHC, "POST", f"{A}/voting/sessions/{sid}/close"))
            if closed:
                res = [(c["nomineeId"], c.get("agreeVotes"), c.get("voteRatio"), c.get("isPassed")) for c in closed["candidates"]]
                check("TC-04z6", f"Hai người bằng tỷ lệ tranh {pool['slots']} suất → chưa ai trúng, chờ bầu lại",
                      len(closed["candidates"]) > pool["slots"] and not any(c.get("isPassed") for c in closed["candidates"]), res)
            refused("TC-04z7", "Vòng chính đã kết thúc: không mở lại được", call(TCHC, "POST", f"{A}/voting/school-sessions",
                    {"periodId": per, "kind": "SCHOOL_CSTDCS", "durationMinutes": 30, "attendeeCount": 2}), "đã kết thúc")
            ensure_chair_signature()
            refused("TC-04z7b", "Còn người bằng phiếu: Chủ tịch chưa ban hành được quyết định", call(CHAIR, "POST", f"{C}/decision",
                    {"periodId": per, "decisionNumber": "[TEST]-sớm"}), "bầu lại")
            tie = ok("TC-04z7c", "Mở vòng bầu lại giữa những người bằng phiếu", call(TCHC, "POST", f"{A}/voting/school-sessions",
                     {"periodId": per, "kind": "SCHOOL_CSTDCS_TIE", "durationMinutes": 30, "attendeeCount": 1}))
            if tie:
                first = tie["candidates"][0]
                vote = {"votes": [{"candidateId": c["id"], "voteChoice": "AGREE" if c is first else "DISAGREE"} for c in tie["candidates"]]}
                ok("TC-04z7d", f"Chủ tịch bầu lại: đồng ý {first['nomineeId']}", call(CHAIR, "POST", f"{A}/voting/sessions/{tie['id']}/vote", vote))
                t2 = ok("TC-04z7e", "Đóng vòng bầu lại", call(TCHC, "POST", f"{A}/voting/sessions/{tie['id']}/close"))
                if t2:
                    passed = [c["nomineeId"] for c in t2["candidates"] if c.get("isPassed")]
                    check("TC-04z7e", f"Đúng {pool['slots']} người nhóm B trúng suất thêm", passed == [first["nomineeId"]],
                          [(c["nomineeId"], c.get("agreeVotes"), c.get("isPassed")) for c in t2["candidates"]])
                    state["school_passed"] = passed
    else:
        refused("TC-04y", "Không còn suất / không có nhóm B: không mở được họp Hội đồng trường", call(TCHC, "POST", f"{A}/voting/school-sessions",
                {"periodId": per, "kind": "SCHOOL_CSTDCS", "durationMinutes": 30, "attendeeCount": 1}))

    fl = ok("TC-04z8", "Danh sách chốt khen thưởng toàn trường", call(TCHC, "GET", f"{C}/final-list?periodId={per}"))
    if fl:
        ppl = fl.get("people", [])
        state["final"] = fl
        check("TC-04z8", "Họp Hội đồng trường đã xong (voteFinished)", fl.get("voteFinished") is True)
        cst = sorted(p["personalId"] for p in ppl if p.get("isCstdcs"))
        want = sorted(set(state.get("groupA", [])) | set(state.get("school_passed", [])))
        check("TC-04z8", "CSTĐCS = nhóm A (khoa bầu) + nhóm B trúng ở Hội đồng trường", cst == want, f"có {cst}, mong đợi {want}")
        d3 = next((p for p in ppl if p["personalId"] == DISAGREED), None)
        check("TC-04z8", f"{DISAGREED} (bị hạ HTNV) giữ kết quả xếp loại của đơn vị", d3 and d3.get("finalRating") == HTNV, d3 and d3.get("finalRating"))

    ui = state["ui"]
    def appraisal_ui():
        page = ui.open(TCHC, "/council/appraisal-dashboard")
        ui.pick_period(page)
        ui.shot("04_council_appraisal_dashboard")
        return ui.has_text(page, "Công nghệ thông tin") or ui.has_text(page, "Công nghệ Thông tin"), "bảng thẩm định có Khoa CNTT"
    ui_step("TC-04z9", "UI: TC-HC thấy hồ sơ Khoa trên màn thẩm định", appraisal_ui)


def ensure_chair_signature():
    """Chủ tịch HĐ trường ký bằng chữ ký Profile: kiểm tra nhánh chưa có chữ ký rồi gán tạm (dọn dẹp trả lại như cũ)."""
    if "chair_sig" in state: return
    me = call(CHAIR, "GET", "/users/my-info")[1] or {}
    state["chair_sig"] = me.get("signatureUrl")
    if not state["chair_sig"]:
        refused("TC-05b", "Chủ tịch chưa có chữ ký Profile thì không ký được", call(CHAIR, "POST", f"{A}/council/decision",
                {"periodId": state["period"], "decisionNumber": "[TEST]-x"}), "chữ ký")
        ok("TC-05c", "Chủ tịch cập nhật chữ ký Profile", call(CHAIR, "PUT", "/users/my-signature", {"signatureUrl": SIG}))


# ══ GĐ5 — Ký & ban hành quyết định ══════════════════════════════════════
def phase5():
    print("\n══ GĐ5 · Chủ tịch HĐ trường ký & ban hành quyết định ══")
    per = state["period"]
    C = f"{A}/council"
    req = {"periodId": per, "decisionNumber": "[TEST]-999/QĐ-ĐHCN", "signerTitle": "HIỆU TRƯỞNG", "summary": "[TEST] Công nhận danh hiệu thi đua"}
    refused("TC-05a", "Thành viên HĐ (không phải Chủ tịch) không ban hành được", call(TCHC, "POST", f"{C}/decision", req))
    ensure_chair_signature()
    refused("TC-05d", "Thiếu số quyết định bị từ chối", call(CHAIR, "POST", f"{C}/decision", {**req, "decisionNumber": " "}), "số quyết định")
    d = ok("TC-05e", "Chủ tịch ký & ban hành quyết định", call(CHAIR, "POST", f"{C}/decision", req))
    if d:
        fl = state.get("final", {}).get("people", [])
        want_ldtt = sum(1 for p in fl if p.get("isLdtt")); want_cst = sum(1 for p in fl if p.get("isCstdcs"))
        check("TC-05e", "Số LĐTT / CSTĐCS trên QĐ khớp danh sách chốt", d.get("totalLdttCount") == want_ldtt and d.get("totalCstdcsCount") == want_cst,
              f"QĐ: {d.get('totalLdttCount')} LĐTT, {d.get('totalCstdcsCount')} CSTĐCS; danh sách: {want_ldtt}, {want_cst}")
    refused("TC-05f", "Ban hành lần hai bị từ chối", call(CHAIR, "POST", f"{C}/decision", req))
    p = next((x for x in call("superadmin", "GET", f"{A}/periods")[1] if x["id"] == per), {})
    check("TC-05g", "Đợt chuyển sang Lưu trữ (ARCHIVED)", p.get("status") == "ARCHIVED", p.get("status"))
    my = call("gv_dangvien", "GET", f"{A}/personal-evaluations/my-dossier?periodId={per}")
    check("TC-05h", "Hồ sơ cá nhân chuyển FINAL_APPROVED", my[0] == 200 and (my[1] or {}).get("status") == "FINAL_APPROVED", f"{my[0]} {(my[1] or {}).get('status') if my[0] == 200 else my[1]}")
    dec = call("gv_normal", "GET", f"{C}/decision?periodId={per}")
    check("TC-05i", "Mọi người đăng nhập xem được quyết định đã công bố", dec[0] == 200 and (dec[1] or {}).get("decisionNumber") == req["decisionNumber"], dec)
    refused("TC-05j", "Đợt đã lưu trữ: không nộp hồ sơ / họp được nữa", call(TCHC, "POST", f"{A}/voting/school-sessions",
            {"periodId": per, "kind": "SCHOOL_CSTDCS", "durationMinutes": 30, "attendeeCount": 1}), "ban hành")
    hist = call("gv_dangvien", "GET", "/api/ees/v1/my-history")
    if hist[0] == 200:
        mine = [h for h in (hist[1] or []) if h.get("academicYear") == state["year"]]
        check("TC-05k", "Lịch sử thi đua cá nhân được ghi tự động (xếp loại + danh hiệu)", len(mine) >= 2, [h.get("content") for h in mine])

    ui = state["ui"]
    def decision_ui():
        page = ui.open(TCHC, "/council/decision-issuance")
        ui.pick_period(page)
        ui.shot("05_decision_issued")
        return ui.has_text(page, "[TEST]-999/QĐ-ĐHCN"), "trang Ban hành quyết định hiển thị số QĐ"
    ui_step("TC-05l", "UI: màn Ban hành quyết định hiển thị QĐ đã ký", decision_ui)

    def staff_result_ui():
        page = ui.open("gv_dangvien", "/evaluation/my-history")
        ok_ = ui.has_text(page, state["year"].replace("-", " - ")) or ui.has_text(page, state["year"])
        ui.shot("05_staff_history")
        body = page.locator("body").inner_text()
        return ok_ and "Chiến sĩ thi đua cơ sở" in body and "[TEST]-999" in body, "Lịch sử thi đua có năm học test, CSTĐCS và số QĐ"
    ui_step("TC-05m", "UI: viên chức thấy danh hiệu + số QĐ trong Lịch sử thi đua", staff_result_ui)


def cleanup():
    print("\n══ Dọn dẹp ══")
    if "chair_sig" in state and not state["chair_sig"]:
        c, _ = call(CHAIR, "PUT", "/users/my-signature", {"signatureUrl": ""})
        print(f"     trả lại chữ ký superadmin như cũ (trống): {c}")
    per = state.get("period")
    if per:
        p = next((x for x in call("superadmin", "GET", f"{A}/periods")[1] if x["id"] == per), {})
        if p.get("status") == "OPEN":
            call("superadmin", "PATCH", f"{A}/periods/{per}/status?status=CLOSED")
        if p.get("status") in ("OPEN", "CLOSED"):
            call("superadmin", "PATCH", f"{A}/periods/{per}/status?status=ARCHIVED")
    for pid_ in state.get("restore_open", []):
        c, m = call("superadmin", "PATCH", f"{A}/periods/{pid_}/status?status=OPEN")
        print(f"     mở lại đợt đang dùng trước khi test: {c} {'' if c == 200 else m}")


def main():
    from playwright.sync_api import sync_playwright
    year_arg = sys.argv[1] if len(sys.argv) > 1 else None
    with sync_playwright() as pw:
        state["ui"] = Ui(pw)
        try:
            phase0(year_arg)
            for ph in (phase1, phase2, phase3, phase4, phase5):
                try:
                    ph()
                except Exception as e:
                    check(ph.__name__.upper(), "giai đoạn chạy hết không lỗi script", False, f"{type(e).__name__}: {e}")
                    traceback.print_exc()
        finally:
            try: cleanup()
            finally: state["ui"].close()
    if state["ui"].errors:
        check("UI", "Không có lỗi JavaScript trên các trang", False, state["ui"].errors[:3])
    passed = sum(1 for r in results if r[2])
    print(f"\n{passed}/{len(results)} bước đúng kỳ vọng" + (f" · ảnh chụp: {SHOT_DIR}" if os.path.isdir(SHOT_DIR) else ""))
    for tc, name, good in results:
        if not good: print(f"  ✗ [{tc}] {name}")
    sys.exit(0 if passed == len(results) else 1)


if __name__ == "__main__":
    main()
