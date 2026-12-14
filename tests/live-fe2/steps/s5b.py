page.get_by_role("tab", name="Phiếu lệch").click(); time.sleep(2)
shot(page, "s5-deviation"); t = text(page); i = t.find("Phiếu lệch"); log("Tab lệch: " + t[i:i+1500].replace("\n"," | "))
log("Nút: " + str([b.inner_text() for b in page.get_by_role("button").all() if b.is_visible()][-12:]))
