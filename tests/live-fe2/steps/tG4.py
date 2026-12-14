login(page, "tk.cntt.test")
to_my_council(page); time.sleep(1)
shot(page, "G4-my-council"); log("Hội đồng của tôi: " + text(page)[:900].replace("\n"," | "))
