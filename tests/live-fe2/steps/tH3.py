import re
def lab(l, v):
    f = page.get_by_label(l, exact=True)
    if f.count(): f.first.fill(v); return True
    log("  không thấy ô " + l); return False
t = page.get_by_label("Thời gian bắt đầu", exact=True)
log("kiểu ô thời gian: " + str(t.first.get_attribute("type") if t.count() else None))
if t.count(): t.first.fill("08:00" if t.first.get_attribute("type") == "time" else "08 giờ 00, ngày 14/12/2026")
lab("Địa điểm", "Phòng họp Khoa CNTT, phòng X10.01")
lab("Thành phần tham dự", "Hội đồng sáng kiến cấp Khoa gồm 6 thành viên; các tác giả sáng kiến.")
lab("Chủ trì", "PGS.TS. Trần Văn Hùng")
lab("Thư ký", "PGS.TS. Phạm Văn Trưởng Khoa")
lab("Diễn biến cuộc họp", "Các tác giả trình bày sáng kiến; hội đồng trao đổi, chấm điểm theo tiêu chí của Quyết định 142/QĐ-ĐHCN.")
G = ["Hiệu quả thực tế đạt được và ảnh hưởng tích cực đối với đơn vị", "Khả năng tiếp tục duy trì, phát triển mở rộng kết quả thực hiện",
     "Tính độc đáo, sáng tạo của ý tưởng và hợp lý trong triển khai áp dụng", "Kết luận (có đề nghị Hội đồng Sáng kiến Trường xét công nhận hay không)"]
TXT = ["Đã áp dụng tại đơn vị, có số liệu minh chứng.", "Có thể duy trì và mở rộng toàn trường.", "Ý tưởng phù hợp, triển khai hợp lý."]
for g in G:
    fs = page.get_by_label(g, exact=True).all()
    for i, f in enumerate(fs):
        names = page.get_by_label("Tên sáng kiến", exact=True).all()
        nm = names[i].input_value() if i < len(names) else ""
        if g.startswith("Kết luận"):
            passed = any(k in nm for k in ["Hệ thống điểm danh sinh viên", "Chatbot"])
            f.fill("Đề nghị Hội đồng Sáng kiến Trường xét công nhận." if passed else "Chưa đề nghị Hội đồng Sáng kiến Trường xét công nhận.")
        else: f.fill(TXT[G.index(g)])
log("tên các bài: " + str([n.input_value()[:35] for n in page.get_by_label("Tên sáng kiến", exact=True).all()]))
log("tác giả: " + str([n.input_value()[:35] for n in page.get_by_label("Họ và tên tác giả", exact=True).all()]))
shot(page, "H2-filled")
b = page.get_by_role("button", name=re.compile("Tạo file|Tạo biên bản|Tạo tài liệu|Tạo"))
log("nút tạo: " + str(b.all_inner_texts())); b.last.click(); time.sleep(8)
shot(page, "H2-created"); log("Sau tạo: " + text(page)[:500].replace("\n"," | ") + " | lỗi: " + str(page.get_by_role("alert").all_inner_texts()[:3]))
