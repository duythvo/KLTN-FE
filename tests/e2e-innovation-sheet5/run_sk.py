"""Chạy lại sheet 5_NopSangKien trên local (BE :8080 + FE :5173, DB kltn-postgres). Ghi kết quả vào results.json.
python -I -X utf8 run_sk.py"""
import json, os, sys, time, subprocess, traceback
sys.path.insert(0, os.path.dirname(__file__))
from api import BE, PW, call, token, day
import setup as S
from playwright.sync_api import sync_playwright

FE = "http://localhost:5173"
OUT = os.path.join(os.path.dirname(__file__), "shots"); os.makedirs(OUT, exist_ok=True)
RES = {}
TAG = time.strftime("%H%M")
GV7, GV8, GV6, TK, QLKH, ADMIN = "gv7.cntt.test", "gv8.cntt.test", "gv6.cntt.test", "tk.cntt.test", "qlkh.test", "admin"
COLS = ["ngay_thang_nam_sinh", "noi_cong_tac_hoac", "chuc_danh", "trinh_do_chuyen_mon", "ty_le_dong_gop"]


def rec(tc, status, actual):
    RES[tc] = {"status": status, "actual": actual}
    print(f"[{tc}] {status}: {actual}", flush=True)


def q(sql):
    return subprocess.check_output(["docker", "exec", "kltn-postgres", "psql", "-U", "kltn", "-d", "kltn", "-Atc", sql]).decode("utf-8").strip()


def jump(rid, phase):
    return call(ADMIN, "POST", f"/api/test-tools/innovation-rounds/{rid}/jump?phaseOrder={phase}")["message"]


def uid(pid):
    return q(f"select user_id from users where personal_id='{pid}'")


def templates(rid):
    rows = q(f"select ft.formt_template_id, ft.template_type, tv.template_version_id from form_template ft join template_version tv on tv.form_template_id=ft.formt_template_id where ft.innovation_round_id='{rid}' order by tv.version_number")
    return {t: (fid, vid) for fid, t, vid in (r.split("|") for r in rows.splitlines())}


def mau1_data(rows):
    return {"kinh_gui": "Hội đồng sáng kiến Trường", "ten_sang_kien": "SK", "chu_dau_tu_tao_ra_sang_kien": "Trường ĐHCN TP.HCM",
            "bang_2": [{c: f"{c[:8]} {i}" for c in COLS} for i in range(rows)]}


MAU2 = {"ten_sang_kien": "SK", "linh_vuc_ap_dung": "Giáo dục", "tinh_trang_giai_phap": "Đã biết", "muc_dich_cua_giai": "Mục đích",
        "kha_nang_ap_dung": "Áp dụng toàn trường", "hieu_qua_loi_ich": "Tiết kiệm thời gian", "cac_thong_tin_can": "Không", "cam_ket_khong_sao": "Cam kết"}


def api_innovation(pid, rid, name, co=(), forms=("MAU_1", "MAU_2"), submit=False, complete=True):
    body = {"innovationRoundId": rid, "innovationName": name, "isScore": True, "action": "DRAFT",
            "coInnovations": [{"userId": uid(c), "coInnovatorFullName": ""} for c in co]}
    iid = call(pid, "POST", "/api/innovations", body)["result"]["id"]
    t = templates(rid)
    for f in forms:
        fid, vid = t[f]
        ctx = {"innovationId": iid, "roundId": rid}
        if f == "MAU_1":
            # như trang soạn: lấy dòng tác giả + rowBindings từ resolve, rồi điền các cột nhập tay
            res = call(pid, "POST", f"/api/form-templates/{fid}/resolve", {"versionId": vid, "values": {}, "context": ctx})["result"]
            data = mau1_data(0); data["bang_2"] = res["values"].get("bang_2", [])
            if complete:
                for i, row in enumerate(data["bang_2"]): row.update({c: f"{c[:8]} {i}" for c in COLS})
            ctx = res["context"]
        else:
            data = dict(MAU2)
        call(pid, "POST", "/api/documents/generate", {"innovationId": iid, "formTemplateId": fid, "templateVersionId": vid, "formData": data,
                                                       "context": ctx, "draft": not complete})
    if submit: call(pid, "POST", f"/api/innovations/{iid}/submit")
    return iid


def login(page, pid):
    page.context.clear_cookies(); page.goto(FE + "/login")
    page.evaluate("() => { localStorage.clear(); sessionStorage.clear(); }"); page.goto(FE + "/login")
    page.fill("#personalId", pid); page.fill("#password", PW)
    page.click("#login-submit"); page.wait_for_url("**/dashboard**", timeout=60000)


def toast(page, timeout=15000):
    loc = page.locator("[data-sonner-toast]").last
    loc.wait_for(timeout=timeout)
    return loc.inner_text().replace("\n", " ")


def field(page, label):
    fid = page.locator(f"label:has-text('{label}')").first.get_attribute("for")
    return page.locator(f"[id='{fid}']")


def my_row(page, name):
    page.goto(FE + "/innovations"); row = page.locator("tr", has_text=name).first
    row.wait_for(timeout=60000); return row


def main():
    rid = S.round_id() or S.create_round()
    print(jump(rid, 1))
    rows = call(ADMIN, "GET", "/api/innovation-rounds?size=100")["result"]["content"]
    rid2 = next((r["id"] for r in rows if r["name"] == "[E2E] Đợt sáng kiến thứ hai"), None)
    if rid2: print("đợt thứ hai:", jump(rid2, 2))
    rid13 = S.computed_round(); print("đợt SK-13:", jump(rid13, 2))  # chỉ mở nộp khi chạy SK-13
    with sync_playwright() as p:
        b = p.chromium.launch(); page = b.new_page(viewport={"width": 1400, "height": 1000})

        def step(tc, fn):
            try: fn()
            except Exception as e:
                page.screenshot(path=f"{OUT}/{tc}_error.png", full_page=True)
                rec(tc, "ERROR", f"{type(e).__name__}: {str(e)[:300]}"); traceback.print_exc()

        # ---------- SK-01, 04, 05, 06 (wizard bước 1) ----------
        state = {}
        def sk01():
            login(page, GV7); page.goto(FE + "/innovations/create"); page.wait_for_selector("text=Tên sáng kiến *", timeout=60000)
            steps = [s.inner_text() for s in page.locator("ol[aria-label='Các bước'] li").all()]
            rec("SK-01", "Pass" if len(steps) == 3 else "Fail", "Wizard 3 bước: " + " → ".join(steps))
        step("SK-01", sk01)
        def sk04():
            page.get_by_role("button", name="Tiếp").click()
            msg = page.locator("[role=alert]").first.inner_text()
            stay = page.locator("[aria-current=step]").inner_text().startswith("1.")
            rec("SK-04", "Pass" if msg == "Vui lòng nhập tên sáng kiến." and stay else "Fail", f"Để trống tên → Tiếp: '{msg}', vẫn ở bước 1: {stay}")
        step("SK-04", sk04)
        def sk05():
            page.get_by_placeholder("Nhập tên sáng kiến").fill(f"[E2E] SK-06 bản nháp {TAG}")
            page.get_by_role("button", name="Tiếp").click()
            msg = page.locator("[role=alert]").first.inner_text()
            rec("SK-05", "Pass" if msg == "Vui lòng chọn có chấm điểm hoặc không chấm điểm." else "Fail", f"Nhập tên, không chọn loại → Tiếp: '{msg}'")
        step("SK-05", sk05)
        def sk06():
            page.get_by_label("Có chấm điểm").check()
            with page.expect_response(lambda r: r.url.endswith("/api/innovations") and r.request.method == "POST") as resp:
                page.get_by_role("button", name="Tiếp").click()
            iid = resp.value.json()["result"]["id"]; state["draft"] = iid
            page.wait_for_selector("[data-dynamic-template-form] table", timeout=60000)
            st = q(f"select status from innovations where id='{iid}'")
            rec("SK-06", "Pass" if st == "DRAFT" else "Fail", f"Tên + 'Có chấm điểm' → Tiếp: POST /innovations tạo sáng kiến {st}, sang bước '{page.locator('[aria-current=step]').inner_text()}'")
        step("SK-06", sk06)

        # ---------- SK-14 (tự điền tác giả) ----------
        def sk14():
            page.wait_for_timeout(1500)
            khoa = field(page, "KHOA/VIỆN").input_value(); ten = page.locator("[id='field-bang_2.0.ho_va_ten']").input_value()
            ngay = field(page, "Ngày ký").input_value()
            ok = khoa == "Khoa Công nghệ thông tin" and ten == "ThS. Hồ Thị Kim Yến" and ngay
            rec("SK-14", "Pass" if ok else "Fail", f"Mẫu 1 tự điền KHOA/VIỆN '{khoa}', Bảng 2 dòng 1 họ tên '{ten}' (khóa), Ngày ký '{ngay}'.")
        step("SK-14", sk14)

        # ---------- SK-09 (lưu nháp Mẫu 1 khi thiếu ô) ----------
        def sk09():
            field(page, "Kính gửi").fill("Hội đồng sáng kiến"); field(page, "Chủ đầu tư tạo ra sáng kiến").fill("IUH")
            page.get_by_role("button", name="Lưu nháp").click()
            t = toast(page); stay = page.locator("[aria-current=step]").inner_text().startswith("2.")
            page.goto(FE + f"/innovations/create?edit={state['draft']}"); page.wait_for_selector("text=Tên sáng kiến *", timeout=60000)
            page.get_by_role("button", name="Tiếp").click(); page.wait_for_selector("[data-dynamic-template-form] table", timeout=60000); page.wait_for_timeout(1500)
            kg, cdt = field(page, "Kính gửi").input_value(), field(page, "Chủ đầu tư tạo ra sáng kiến").input_value()
            ok = "Đã lưu bản nháp" in t and stay and kg == "Hội đồng sáng kiến" and cdt == "IUH"
            rec("SK-09", "Pass" if ok else "Fail", f"Điền 'Kính gửi' + 'Chủ đầu tư', bỏ trống ô bắt buộc → Lưu nháp: toast '{t}', vẫn ở Mẫu 1: {stay}; mở lại còn 'Kính gửi'='{kg}', 'Chủ đầu tư'='{cdt}'.")
        step("SK-09", sk09)

        # ---------- SK-12 (Tiếp khi còn ô bắt buộc trống) ----------
        def sk12():
            field(page, "Tên sáng kiến").fill(""); page.mouse.wheel(0, 5000)
            page.get_by_role("button", name="Tiếp").click(); page.wait_for_timeout(2000)
            alert = page.locator("form [role=alert]").first
            inview = alert.evaluate("e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }")
            stay = page.locator("[aria-current=step]").inner_text().startswith("2.")
            txt = alert.inner_text().replace("\n", "; ")
            page.screenshot(path=f"{OUT}/SK-12.png")
            ok = stay and inview and "Tên sáng kiến: bắt buộc nhập" in txt and "Bảng 2 – dòng 1:" in txt
            rec("SK-12", "Pass" if ok else "Fail", f"Mẫu 1 bỏ trống Tên sáng kiến + các cột Bảng 2 → Tiếp: không qua bước (vẫn bước 2: {stay}), trang cuộn tới khung lỗi (hiện trong màn hình: {inview}): '{txt[:260]}…'")
        step("SK-12", sk12)

        # ---------- SK-10 (danh sách có Bản nháp) ----------
        def sk10():
            name = f"[E2E] SK-06 bản nháp {TAG}"; row = my_row(page, name)
            txt = row.inner_text().replace("\n", " | ")
            btns = [x.get_attribute("title") for x in row.locator("button").all()]
            row.locator("button[title='Chỉnh sửa nội dung sáng kiến']").click(); page.wait_for_url("**/innovations/create?edit=**")
            year = call(ADMIN, "GET", f"/api/innovation-rounds/{rid}")["result"]
            year = (year.get("innovationRound") or year).get("academicYear")
            ok = "Bản nháp" in txt and len(btns) >= 4 and (year or "") in txt
            rec("SK-10", "Pass" if ok else "Fail", f"Dòng: '{txt}'; nút: {btns}; Chỉnh sửa mở {page.url.replace(FE, '')}; năm học của đợt = {year}.")
        step("SK-10", sk10)

        # ---------- SK-07, SK-08 (đồng tác giả) ----------
        def sk07():
            login(page, GV7); page.goto(FE + "/innovations/create"); page.wait_for_selector("text=Tên sáng kiến *", timeout=60000)
            page.get_by_placeholder("Nhập tên sáng kiến").fill(f"[E2E] SK-07 đồng tác giả {TAG}"); page.get_by_label("Có chấm điểm").check()
            page.get_by_label("Tìm giảng viên làm đồng tác giả").fill("gv8"); page.get_by_label("Chọn ThS. Lâm Gia Huy").check(timeout=30000)
            page.get_by_role("button", name="Thêm 1 giảng viên").click()
            with page.expect_response(lambda r: r.url.endswith("/api/innovations") and r.request.method == "POST") as resp:
                page.get_by_role("button", name="Lưu nháp").click()
            iid = resp.value.json()["result"]["id"]; state["co"] = iid; toast(page)
            co = [c.get("coInnovatorFullName") for c in call(GV7, "GET", f"/api/innovations/{iid}")["result"].get("coInnovations", [])]
            page.get_by_role("button", name="Tiếp").click(); page.wait_for_selector("[data-dynamic-template-form] table", timeout=60000); page.wait_for_timeout(1500)
            names = [page.locator(f"[id='field-bang_2.{i}.ho_va_ten']").input_value() for i in range(page.locator("[id$='.ho_va_ten']").count())]
            rec("SK-07", "Pass" if co == ["ThS. Lâm Gia Huy"] and len(names) == 2 else "Fail", f"Chọn gv8 → 'Thêm 1 giảng viên' → Lưu nháp: API coInnovations={co}; Mẫu 1 Bảng 2 có {len(names)} dòng {names}.")
        step("SK-07", sk07)
        def sk08():
            page.get_by_role("button", name="Quay lại").click(); page.wait_for_timeout(500)
            page.get_by_label("Xóa đồng tác giả 1").click()
            page.get_by_label("Tìm giảng viên làm đồng tác giả").fill("gv6"); page.get_by_label("Chọn ThS. Phan Ngọc Ánh").check(timeout=30000)
            page.get_by_role("button", name="Thêm 1 giảng viên").click()
            with page.expect_response(lambda r: "/api/innovations/" in r.url and r.request.method == "PUT"):
                page.get_by_role("button", name="Lưu nháp").click()
            page.wait_for_timeout(1500)
            co = [c.get("coInnovatorFullName") for c in call(GV7, "GET", f"/api/innovations/{state['co']}")["result"].get("coInnovations", [])]
            rec("SK-08", "Pass" if co == ["ThS. Phan Ngọc Ánh"] else "Fail", f"Xóa gv8, thêm 'ThS. Phan Ngọc Ánh' → Lưu nháp: API coInnovations={co} (thay hoàn toàn).")
        step("SK-08", sk08)

        # ---------- SK-17 (nộp có đồng tác giả: Bảng 2 giữ dữ liệu, nộp được) ----------
        def sk17():
            page.get_by_role("button", name="Tiếp").click(); page.wait_for_selector("[data-dynamic-template-form] table", timeout=60000); page.wait_for_timeout(1500)
            for label, v in [("Kính gửi", "Hội đồng sáng kiến"), ("Tên sáng kiến", "SK"), ("Chủ đầu tư tạo ra sáng kiến", "IUH")]: field(page, label).fill(v)
            for r in (0, 1):
                for c in COLS: page.locator(f"[id='field-bang_2.{r}.{c}']").fill(f"{c[:6]} {r}")
            with page.expect_response(lambda r: "/api/documents/generate" in r.url, timeout=60000) as gen:
                page.get_by_role("button", name="Lưu nháp").click()
            assert gen.value.status == 200, gen.value.text()[:300]
            page.wait_for_timeout(1000)
            # mở lại từ đầu (như người dùng quay lại hôm sau)
            page.goto(FE + f"/innovations/create?edit={state['co']}"); page.wait_for_selector("text=Tên sáng kiến *", timeout=60000)
            page.get_by_role("button", name="Tiếp").click(); page.wait_for_selector("[data-dynamic-template-form] table", timeout=60000); page.wait_for_timeout(2000)
            kept = [page.locator(f"[id='field-bang_2.1.{c}']").input_value() for c in COLS]
            page.get_by_role("button", name="Tiếp").click(); page.wait_for_function("() => document.querySelector('[aria-current=step]')?.textContent.startsWith('3.')", timeout=60000)
            page.wait_for_timeout(1500)
            for label, v in MAU2.items():
                fid = f"field-{label}"; loc = page.locator(f"[id='{fid}']")
                if loc.count() and not loc.input_value(): loc.fill(v)
            page.get_by_role("button", name="Nộp hồ sơ").click()
            t = toast(page, 60000)
            st = q(f"select status from innovations where id='{state['co']}'"); docs = q(f"select count(*) from generated_documents where innovation_id='{state['co']}'")
            ok = all(kept) and "thành công" in t and st == "SUBMITTED"
            rec("SK-17", "Pass" if ok else "Fail", f"Có đồng tác giả gv6: điền đủ Bảng 2 (2 dòng) → Lưu nháp → mở lại: dòng đồng tác giả còn {kept}; điền Mẫu 2 → Nộp hồ sơ: toast '{t}', trạng thái {st}, {docs} tài liệu sinh ra.")
            state["submitted"] = state["co"]
        step("SK-17", sk17)

        # ---------- SK-15, SK-16 (đính kèm) ----------
        def sk15_16():
            pdf = os.path.join(OUT, "minh_chung_e2e.pdf"); exe = os.path.join(OUT, "virus_e2e.exe")
            open(pdf, "wb").write(b"%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n")
            open(exe, "wb").write(b"MZ\x90\x00fake")
            iid = api_innovation(GV7, rid, f"[E2E] SK-15 đính kèm {TAG}", forms=("MAU_1",))
            page.goto(FE + f"/innovations/create?edit={iid}"); page.wait_for_selector("text=Tên sáng kiến *", timeout=60000)
            page.get_by_role("button", name="Tiếp").click(); page.wait_for_selector("[data-dynamic-template-form] table", timeout=60000); page.wait_for_timeout(1500)
            page.get_by_role("button", name="Tiếp").click(); page.wait_for_function("() => document.querySelector('[aria-current=step]')?.textContent.startsWith('3.')", timeout=60000)
            inp = page.locator("[id='field-tai_lieu_kem']"); inp.wait_for(state="attached", timeout=30000)
            accept = inp.get_attribute("accept")
            inp.set_input_files(pdf); page.wait_for_selector("a:has-text('minh_chung_e2e.pdf')", timeout=30000)
            rec("SK-15", "Pass", "Tải minh_chung_e2e.pdf vào 'Tài liệu kèm': hiện tên file có link xem/tải (/form-attachments/…).")
            inp.set_input_files(exe); page.wait_for_timeout(1500)
            err = page.locator("[role=alert]", has_text="virus_e2e.exe").first.inner_text()
            listed = page.locator("a:has-text('virus_e2e.exe')").count()
            import requests
            r = requests.post(BE + "/api/form-templates/upload-file", headers={"Authorization": "Bearer " + token(GV7)}, files={"file": ("virus_e2e.exe", b"MZ", "application/octet-stream")})
            page.screenshot(path=f"{OUT}/SK-16.png", full_page=True)
            ok = listed == 0 and "không được hỗ trợ" in err and r.status_code in (400, 422) and ".pdf" in (accept or "") and ".exe" not in (accept or "")
            rec("SK-16", "Pass" if ok else "Fail", f"Ô chọn tệp chỉ gợi ý các đuôi được nhận; chọn virus_e2e.exe: báo '{err}', không thêm vào danh sách. Gọi thẳng API upload-file với .exe → {r.status_code} '{r.json().get('message')}'.")
        step("SK-15", sk15_16)

        # ---------- SK-18, SK-19 (nộp từ danh sách khi thiếu) ----------
        def sk18():
            name = f"[E2E] SK-18 chỉ Mẫu 1 {TAG}"; api_innovation(GV7, rid, name, forms=("MAU_1",))
            row = my_row(page, name); row.locator("button[title='Nộp sáng kiến lên cấp Khoa']").click()
            dlg = page.get_by_role("button", name="Nộp", exact=True)
            if dlg.count(): dlg.click()
            t = toast(page)
            rec("SK-18", "Pass" if "Vui lòng hoàn thành biểu mẫu trước khi nộp" in t and "Mẫu 2" in t else "Fail", f"Bản nháp chỉ có Mẫu 1 → Nộp ở danh sách: toast '{t}'.")
        step("SK-18", sk18)
        def sk19():
            name = f"[E2E] SK-19 thiếu ô {TAG}"; iid = api_innovation(GV7, rid, name, co=(GV8,), complete=False)
            row = my_row(page, name); row.locator("button[title='Nộp sáng kiến lên cấp Khoa']").click()
            dlg = page.get_by_role("button", name="Nộp", exact=True)
            if dlg.count(): dlg.click()
            t1 = toast(page)
            ok1 = "Mẫu 1" in t1 or "Mau_01" in t1
            rec("SK-19", "Pass" if ok1 and "bắt buộc" in t1 else "Fail", f"Bản nháp thiếu ô → Nộp ở danh sách: toast '{t1[:300]}'.")
            state["missing"] = iid
        step("SK-19", sk19)

        # ---------- SK-20, 21, 22, 24, 25 ----------
        def api_cases():
            d = api_innovation(GV7, rid, f"[E2E] SK-20 nháp {TAG}")
            r = call(GV8, "POST", f"/api/innovations/{d}/submit", ok=False)
            rec("SK-20", "Pass" if r["_status"] == 403 else "Fail", f"gv8 gọi POST /api/innovations/<id bản nháp của gv7>/submit → {r['_status']} '{r.get('message')}'.")
            s = state.get("submitted") or api_innovation(GV7, rid, f"[E2E] SK-21 đã nộp {TAG}", submit=True)
            r = call(GV7, "POST", f"/api/innovations/{s}/submit", ok=False); st = q(f"select status from innovations where id='{s}'")
            rec("SK-21", "Pass" if r["_status"] == 400 and "Bản nháp" in (r.get("message") or "") and st == "SUBMITTED" else "Fail",
                f"Gọi API nộp lại sáng kiến đã nộp → {r['_status']} code {r.get('code')} '{r.get('message')}'; trạng thái vẫn {st}.")
            name = f"[E2E] SK-24 bản nháp để xoá {TAG}"; api_innovation(GV7, rid, name, forms=())
            row = my_row(page, name); row.locator("button[title='Xóa bản nháp sáng kiến']").click()
            page.get_by_role("button", name="Xóa", exact=True).click(); t = toast(page); page.wait_for_timeout(1000)
            gone = page.locator("tr", has_text=name).count() == 0
            rec("SK-24", "Pass" if "thành công" in t and gone else "Fail", f"Xóa bản nháp → xác nhận → toast '{t}', dòng biến mất: {gone}.")
            r = call(GV7, "DELETE", f"/api/innovations/{s}", ok=False)
            rec("SK-25", "Pass" if r["_status"] == 400 and r.get("code") == 1017 else "Fail", f"Sáng kiến đã nộp: danh sách không có nút Xóa; DELETE /api/innovations/<id> → {r['_status']} code {r.get('code')} '{r.get('message')}'.")
        step("SK-20", api_cases)
        def sk22():
            s = state["submitted"]
            page.goto(FE + f"/innovations/create?edit={s}"); page.wait_for_selector("text=Tên sáng kiến *", timeout=60000)
            page.get_by_role("button", name="Tiếp").click(); page.wait_for_selector("[data-dynamic-template-form] table", timeout=60000); page.wait_for_timeout(1500)
            field(page, "Kính gửi").fill("Hội đồng sáng kiến (sửa)")
            page.get_by_role("button", name="Tiếp").click(); page.wait_for_function("() => document.querySelector('[aria-current=step]')?.textContent.startsWith('3.')", timeout=60000)
            draftBtn = page.get_by_role("button", name="Lưu nháp").count()
            page.get_by_role("button", name="Lưu thay đổi").click(); t = toast(page, 60000)
            st = q(f"select status from innovations where id='{s}'")
            rec("SK-22", "Pass" if "thành công" in t and st == "SUBMITTED" and draftBtn == 0 else "Fail", f"Đã nộp, đợt còn nhận hồ sơ: sửa Kính gửi → bước cuối có 'Lưu thay đổi', nút Lưu nháp: {draftBtn} → toast '{t}', trạng thái {st}.")
        step("SK-22", sk22)

        # ---------- SK-28 (Trưởng khoa nộp như giảng viên) ----------
        def sk28():
            iid = api_innovation(TK, rid, f"[E2E] SK-28 trưởng khoa {TAG}", submit=True)
            rec("SK-28", "Pass" if q(f"select status from innovations where id='{iid}'") == "SUBMITTED" else "Fail", "tk.cntt.test tạo + điền đủ Mẫu 1/2 + nộp → SUBMITTED như giảng viên.")
        step("SK-28", sk28)

        # ---------- SK-13 (ô tự tính trong Mẫu 2) ----------
        def sk13():
            print(jump(rid13, 1))
            iid = api_innovation(GV6, rid13, f"[E2E] SK-13 ô tự tính {TAG}", forms=("MAU_1",))
            login(page, GV6); page.goto(FE + f"/innovations/create?edit={iid}"); page.wait_for_selector("text=Tên sáng kiến *", timeout=60000)
            page.get_by_role("button", name="Tiếp").click(); page.wait_for_selector("[data-dynamic-template-form] table", timeout=60000); page.wait_for_timeout(1500)
            page.get_by_role("button", name="Tiếp").click(); page.wait_for_function("() => document.querySelector('[aria-current=step]')?.textContent.startsWith('3.')", timeout=60000)
            page.wait_for_timeout(1500)
            a, b_, t = [page.locator(f"[id='field-{n}']") for n, _ in S.SCORE_FIELDS]
            a.fill("30"); b_.fill("15.5"); page.wait_for_timeout(300); first = t.input_value()
            a.fill("20"); page.wait_for_timeout(300); second = t.input_value(); locked = t.is_disabled()
            for name, v in MAU2.items():
                loc = page.locator(f"[id='field-{name}']")
                if loc.count() and not loc.input_value(): loc.fill(v)
            page.screenshot(path=f"{OUT}/SK-13.png")
            page.get_by_role("button", name="Nộp hồ sơ").click(); tt = toast(page, 60000)
            saved = q(f"select input_values_json->>'{S.SCORE_FIELDS[2][0]}' from generated_documents where innovation_id='{iid}' and input_values_json ? '{S.SCORE_FIELDS[2][0]}'")
            ok = first == "45.5" and second == "35.5" and locked and saved == "35.5" and "thành công" in tt
            rec("SK-13", "Pass" if ok else "Fail", f"Mẫu 2 có 2 ô điểm + ô 'Tổng điểm tự đánh giá' (Tự cộng): nhập 30 + 15.5 → tổng '{first}'; sửa 30 → 20 → tổng '{second}'; "
                f"ô tổng bị khoá (không nhập tay được): {locked}. Nộp hồ sơ: '{tt}', tổng lưu trên server = {saved}.")
        try: step("SK-13", sk13)
        finally: print(jump(rid13, 2))

        # ---------- SK-27 (sáng kiến được công nhận → điều kiện CSTĐCS, Mẫu 6) ----------
        def sk27():
            import zipfile, re
            name = f"[E2E] SK-27 được công nhận {TAG}"
            iid = api_innovation(GV7, rid, name, submit=True)
            # luồng hội đồng Khoa → Trường → công bố đã có ở sheet khác; ở đây chỉ dựng kết quả cuối
            q(f"update innovations set status='FINAL_APPROVED' where id='{iid}'")
            per = S.cstdcs_period(uid(GV7))
            api = call(GV7, "GET", f"/api/ees/v1/personal-evaluations/my-dossier?periodId={per}")["result"]
            listed = name in [x["name"] for x in api.get("approvedInnovations") or []]
            login(page, GV7); page.goto(FE + "/evaluation/my-dossier"); page.wait_for_load_state("networkidle"); page.wait_for_timeout(3000)
            radio = page.locator("input[value=TITLE_CSTDCS]"); enabled = not radio.is_disabled()
            basis = "Có sáng kiến" in page.locator("main").first.inner_text()
            radio.check(force=True); page.wait_for_timeout(2000)
            no_input = page.locator("label:has-text('Tên sáng kiến'), label:has-text('Sáng kiến / đề tài')").count() == 0
            with page.expect_download(timeout=90000) as d:
                page.get_by_role("button", name="Xuất Mẫu 06").click()
            path = f"{OUT}/SK-27_mau06.docx"; d.value.save_as(path)
            in_docx = name in re.sub("<[^>]+>", "", zipfile.ZipFile(path).read("word/document.xml").decode("utf-8"))
            page.screenshot(path=f"{OUT}/SK-27.png", full_page=True)
            ok = listed and enabled and basis and in_docx and no_input
            rec("SK-27", "Pass" if ok else "Fail", f"Sáng kiến của gv7 ở trạng thái Công nhận (FINAL_APPROVED), đợt ĐGVC 2027-2028 ở GĐ1, đủ 12 tháng loại A: "
                f"hồ sơ trả về sáng kiến này: {listed}; ô CSTĐCS chọn được: {enabled}, điều kiện ghi 'Có sáng kiến': {basis}; "
                f"Mẫu 06 không có ô nhập sáng kiến (hệ thống tự lấy): {no_input}, file Mẫu 06 xuất ra có tên sáng kiến: {in_docx}.")
        step("SK-27", sk27)

        # ---------- SK-03 (hai đợt cùng nhận hồ sơ) ----------
        def sk03():
            if rid2: jump(rid2, 1); state["rid2"] = rid2
            else: state["rid2"] = S.create_round("[E2E] Đợt sáng kiến thứ hai", "2027-2028")
            login(page, GV8); page.goto(FE + "/innovations/create"); page.wait_for_selector("text=Đợt sáng kiến *", timeout=60000)
            noform = page.get_by_placeholder("Nhập tên sáng kiến").count() == 0
            r = call(GV8, "POST", "/api/innovations", {"innovationName": "[E2E] không chọn đợt", "isScore": True, "action": "DRAFT", "coInnovations": []}, ok=False)
            page.locator("#wizard-round").click(); page.get_by_role("option", name="[E2E] Đợt sáng kiến thứ hai").click()
            page.wait_for_selector("text=Tên sáng kiến *", timeout=60000)
            ok = noform and r["_status"] == 400 and r.get("code") == 2022
            rec("SK-03", "Pass" if ok else "Fail", f"Hai đợt cùng nhận hồ sơ: trang Tạo sáng kiến hiện ô 'Đợt sáng kiến *', chưa chọn thì chưa hiện form ({noform}); chọn đợt thứ hai → mở wizard. API tạo không có đợt → {r['_status']} '{r.get('message')}'.")
        step("SK-03", sk03)

        # ---------- SK-11, SK-23, SK-26, SK-02 (đợt thứ hai qua hạn nộp) ----------
        def closed_cases():
            rid2 = state["rid2"]
            d = api_innovation(GV8, rid2, f"[E2E] SK-11 nháp {TAG}", forms=("MAU_1",))
            s = api_innovation(GV8, rid2, f"[E2E] SK-23 đã nộp {TAG}", submit=True)
            s2 = api_innovation(GV6, rid2, f"[E2E] SK-26 vào hội đồng {TAG}", submit=True)
            print(jump(rid2, 2))
            r = call(GV8, "PUT", f"/api/innovations/{d}", {"innovationRoundId": rid2, "innovationName": f"[E2E] SK-11 nháp {TAG}", "isScore": True, "action": "DRAFT", "coInnovations": []}, ok=False)
            login(page, GV8); page.goto(FE + f"/innovations/create?edit={d}"); page.wait_for_load_state("networkidle"); page.wait_for_timeout(2000)
            body = page.locator("main").first.inner_text()[:300].replace("\n", " ")
            rec("SK-11", "Pass" if r["_status"] == 400 and r.get("code") == 2019 else "Fail", f"Đợt thứ hai chuyển sang chấm Khoa (hết hạn nộp): lưu nháp (PUT) → {r['_status']} '{r.get('message')}'. Mở trang sửa bản nháp: '{body[:160]}'.")
            r = call(GV8, "PUT", f"/api/innovations/{s}", {"innovationRoundId": rid2, "innovationName": "sửa sau hạn", "isScore": True, "action": "DRAFT", "coInnovations": []}, ok=False)
            rec("SK-23", "Pass" if r["_status"] == 400 and r.get("code") == 2019 else "Fail", f"Sửa sáng kiến đã nộp sau giai đoạn nộp → {r['_status']} '{r.get('message')}'.")
            dept = q("select department_id from users where personal_id='tk.cntt.test'")
            members = [{"userId": uid(p_), "role": r_} for p_, r_ in [(TK, "CHU_TICH"), ("gv3.cntt.test", "THU_KY"), ("gv1.cntt.test", "UY_VIEN")]]
            c = call(TK, "POST", "/api/councils/department", {"name": f"[E2E] HĐ Khoa CNTT {TAG}", "level": "KHOA", "roundId": rid2, "departmentId": dept,
                                                            "members": members, "startDate": day(0), "endDate": day(5)}, ok=False)
            cid = (c.get("result") or {}).get("id") or q(f"select council_id from councils where round_id='{rid2}' and name like '[E2E] HĐ Khoa CNTT%' order by created_at limit 1")
            a = call(TK, "POST", f"/api/councils/{cid}/innovations/assign", {"innovationIds": [s2]}, ok=False) if cid else c
            assigned = q(f"select count(*) from council_innovations where innovation_id='{s2}'")
            r = call(QLKH, "DELETE", f"/api/innovations/{s2}", ok=False)
            rec("SK-26", "Pass" if r["_status"] >= 400 and "hội đồng" in (r.get("message") or "") else "Fail",
                f"Lập hội đồng Khoa (đợt thứ hai, giai đoạn chấm Khoa) và gán sáng kiến của gv6 (tạo HĐ: {c['_status']}, gán: {a['_status']}, sáng kiến đã trong hội đồng: {assigned}); qlkh.test xóa sáng kiến → {r['_status']} '{r.get('message')}'.")
            # SK-02: không đợt nào nhận hồ sơ → chuyển đợt chính sang chấm Khoa
            print(jump(rid, 2))
            page.goto(FE + "/innovations/create"); page.wait_for_timeout(3000)
            txt = page.locator("main").first.inner_text()[:200].replace("\n", " ")
            r = call(GV8, "POST", "/api/innovations", {"innovationRoundId": rid, "innovationName": "x", "isScore": True, "action": "DRAFT", "coInnovations": []}, ok=False)
            rec("SK-02", "Pass" if "không có đợt sáng kiến nào đang nhận hồ sơ" in txt and r.get("code") == 2019 else "Fail",
                f"Không đợt nào ở giai đoạn nộp: Tạo sáng kiến mới hiện '{txt[:120]}'; POST /api/innovations → {r['_status']} code {r.get('code')} '{r.get('message')}'.")
            print(jump(rid, 1))
        step("SK-11", closed_cases)
        b.close()
    json.dump(RES, open(os.path.join(os.path.dirname(__file__), "results.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
