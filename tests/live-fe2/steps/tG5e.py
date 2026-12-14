score_ui(page, "Chatbot tư vấn tuyển sinh dựa trên mô hình ngôn ngữ lớn", "good", note="Đã xem lại minh chứng, điều chỉnh điểm.", exact=True)
time.sleep(1.5); log("sau chấm lại: " + page.locator("tr", has_text="Chatbot tư vấn").first.inner_text().replace("\n"," | "))
shot(page, "G5-rescored")
