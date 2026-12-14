score_ui(page, "Hệ thống điểm danh sinh viên bằng nhận diện khuôn mặt tích hợp LMS", "high")
time.sleep(1); shot(page, "G4-scored")
log("Sau chấm: " + page.locator("tr", has_text="Hệ thống điểm danh sinh viên").first.inner_text().replace("\n"," | "))
