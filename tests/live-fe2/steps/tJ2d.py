import re
page.get_by_label(re.compile("^Họ tên trưởng đơn vị")).first.fill("ThS. Võ Văn Khoa")
with page.expect_download(timeout=60000) as dl:
    page.get_by_role("button", name="Tạo & tải Word").click()
import shutil; shutil.copy(dl.value.path(), "data/mau5-dot1.docx"); log("J2 tải: " + dl.value.suggested_filename)
