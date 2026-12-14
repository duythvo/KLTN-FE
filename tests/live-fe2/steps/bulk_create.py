"""Tạo + nộp sáng kiến qua API theo đúng luồng giao diện (tạo nháp → sinh Mẫu 1, Mẫu 2 → nộp). python -I steps/bulk_create.py <file json> <roundId>"""
import sys, json, copy; sys.path.insert(0, "."); sys.stdout.reconfigure(encoding="utf-8")
from api import *
items = json.load(open(sys.argv[1], encoding="utf-8")); round_id = sys.argv[2]; submit = (sys.argv[3] if len(sys.argv) > 3 else "submit") == "submit"
T = json.load(open("data/form-template-values.json", encoding="utf-8"))
tpls = req(f"/api/form-templates?innovationRoundId={round_id}", who="qlkh.test")
tpls = tpls.get("result", [])
cur = {t["templateType"]: t for t in tpls if t.get("status") == "ACTIVE" and t.get("templateType") in ("MAU_1", "MAU_2")}
ver = {k: req(f"/api/form-templates/{v['id']}", who="qlkh.test")["result"]["version"]["id"] for k, v in cur.items()}
users = {}
def user(pid):
    if pid not in users:
        users[pid] = [u for u in req(f"/users?keyword={pid}&page=0&size=5")["result"]["content"] if u["personalId"] == pid][0]
    return users[pid]
for it in items:
    me = user(it["who"]); co = [user(p) for p in it["co"]]
    body = {"innovationRoundId": round_id, "innovationName": it["name"], "isScore": it["score"], "action": "DRAFT",
            "coInnovations": [{"userId": c["id"], "coInnovatorFullName": c["fullName"], "coInnovatorDepartmentName": c["departmentName"]} for c in co]}
    mine = [x for x in req("/api/innovations?page=0&size=50", who=it["who"])["result"]["content"] if x["innovationName"] == it["name"]]
    if mine: iid = mine[0]["id"]
    else:
        r = req("/api/innovations", body, who=it["who"])
        if not ok(r): print("TẠO LỖI", it["name"], msg(r)); continue
        iid = r["result"]["id"]
    people = [me] + co; share = [100] if not co else [60] + [40 // len(co)] * len(co)
    rows = [{"so_tt": i + 1, "trinh_do": "Thạc sĩ" if p["fullName"].startswith("ThS") else "Tiến sĩ", "chuc_danh": "Giảng viên", "ho_va_ten": p["fullName"],
             "ngay_sinh": f"198{3 + i}-0{4 + i}-1{2 + i}", "noi_cong_tac": p["departmentName"], "ty_le_dong_gop": share[i]} for i, p in enumerate(people)]
    v1 = copy.deepcopy(T["MAU_1"]["values"]); v1.update({"tac_gia": rows, "khoa_vien": me["departmentName"], "chu_dau_tu": me["departmentName"], "ten_sang_kien": it["name"],
        "ho_ten_tac_gia": me["fullName"], "linh_vuc_ap_dung": it["field"], "dieu_kien_ap_dung": "Cơ sở vật chất hiện có của đơn vị.", "danh_gia_loi_ich": it["hq"], "thong_tin_bao_mat": ""})
    v2 = copy.deepcopy(T["MAU_2"]["values"]); v2.update({"khoa_vien": me["departmentName"], "ten_sang_kien": it["name"], "ho_ten_tac_gia": me["fullName"], "linh_vuc_ap_dung": it["field"],
        "tinh_trang_giai_phap": it["tt"], "muc_dich_giai_phap": it["md"], "noi_dung_giai_phap": it["nd"], "kha_nang_ap_dung": it["kn"], "hieu_qua_loi_ich": it["hq"],
        "dieu_kien_ap_dung": "Cơ sở vật chất hiện có của đơn vị.", "thong_tin_bao_mat": "", "tai_lieu_kem": [], "ho_ten_don_vi": ""})
    bad = False
    for typ, vals in (("MAU_1", v1), ("MAU_2", v2)):
        ctx = {"innovationId": iid, "roundId": round_id} if typ == "MAU_1" else {"innovationId": iid}
        rs = req(f"/api/form-templates/{cur[typ]['id']}/resolve", {"versionId": ver[typ], "values": vals, "context": ctx}, who=it["who"])
        if ok(rs):
            ctx = rs["result"]["context"]
            if typ == "MAU_1":
                got = rs["result"]["values"].get("tac_gia") or []
                for i, row in enumerate(got):
                    if i < len(rows): row.update({k: rows[i][k] for k in ("so_tt", "trinh_do", "chuc_danh", "ngay_sinh", "ty_le_dong_gop")})
                vals["tac_gia"] = got
        else: print("  RESOLVE LỖI", msg(rs))
        g = req("/api/documents/generate", {"innovationId": iid, "formTemplateId": cur[typ]["id"], "templateVersionId": ver[typ], "context": ctx, "formData": vals}, who=it["who"])
        if not ok(g): print("  SINH", typ, "LỖI", msg(g)); bad = True
    s = req(f"/api/innovations/{iid}/submit", {}, who=it["who"]) if submit and not bad else {"code": 1000}
    print(("NỘP" if submit else "NHÁP"), it["who"], "|", it["name"][:60], "|", msg(s), "|", iid)
