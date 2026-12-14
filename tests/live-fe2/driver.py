"""Giữ một cửa sổ trình duyệt mở suốt buổi test; chạy lần lượt các bước thả vào thư mục queue/ (file .py, dùng biến page)."""
import glob, os, time, traceback, io, contextlib
from playwright.sync_api import sync_playwright
import live

HERE = os.path.dirname(os.path.abspath(__file__))
Q = os.path.join(HERE, "queue")
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(os.path.join(HERE, ".profile"), headless=False, slow_mo=250,
        viewport={"width": 1480, "height": 860}, locale="vi-VN", args=["--window-size=1500,950", "--window-position=0,0"])
    page = ctx.pages[0] if ctx.pages else ctx.new_page()
    page.errors = []
    page.on("console", lambda m: page.errors.append(m.text[:200]) if m.type == "error" else None)
    page.on("response", lambda r: page.errors.append(f"HTTP {r.status} {r.request.method} {r.url}") if r.status >= 500 else None)
    page.goto(live.BASE + "/login")
    print("READY", flush=True)
    while True:
        jobs = sorted(glob.glob(os.path.join(Q, "*.py")))
        if not jobs:
            time.sleep(0.5); continue
        job = jobs[0]; out = job[:-3] + ".out"
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf):
            try:
                code = open(job, encoding="utf-8").read()
                exec(compile(code, job, "exec"), {"page": page, "ctx": ctx, **{k: getattr(live, k) for k in dir(live) if not k.startswith("_")}})
                print("DONE")
            except Exception:
                traceback.print_exc(); print("FAILED")
        open(out, "w", encoding="utf-8").write(buf.getvalue())
        os.remove(job)
        if "STOP" in code[:20]: break
    ctx.close()
