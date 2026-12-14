"""Test trực tiếp trên fe2 (có giao diện để người dùng xem). Mỗi bước: python live.py <bước>."""
import os, sys, time, datetime
from playwright.sync_api import sync_playwright

BASE = "https://fe2.rushcord.click"
PW = os.environ.get("LIVE_TEST_PASSWORD", "Password123!")  # mật khẩu chung tài khoản *.test trên DB dev
HERE = os.path.dirname(os.path.abspath(__file__))
BUGS = os.path.join(HERE, "..", "..", "docs", "live-test-bugs-2026-12-11.md")
LOG = []

def log(msg):
    line = f"[{datetime.datetime.now():%H:%M:%S}] {msg}"; LOG.append(line); print(line, flush=True)

def bug(title, detail, shot=None):
    with open(BUGS, "a", encoding="utf-8") as f:
        f.write(f"\n### {title}\n- {detail}\n" + (f"- Ảnh: `tests/live-fe2/shots/{shot}.png`\n" if shot else ""))
    log("BUG: " + title)

def login(page, pid):
    page.goto(BASE + "/login")
    page.evaluate("() => { localStorage.clear(); sessionStorage.clear(); }")
    page.context.clear_cookies()
    page.goto(BASE + "/login"); page.wait_for_selector("#personalId")
    page.fill("#personalId", pid); page.fill("#password", PW); page.click("#login-submit")
    page.wait_for_url(lambda u: "/login" not in u, timeout=30000)
    page.wait_for_load_state("networkidle")
    log(f"Đăng nhập {pid} → {page.url}")
    return page

def visible_text(page, s):
    return page.get_by_text(s).locator("visible=true").first

def shot(page, name):
    page.screenshot(path=os.path.join(HERE, "shots", f"{name}.png"), full_page=False)
    return name

def text(page):
    return page.inner_text("main") if page.locator("main").count() else page.inner_text("body")

LEVELS = {"high": (2, 2, 3), "good": (2, 1, 3), "mid": (1, 1, 2), "low": (0, 0, 0)}

def score_ui(page, title, level, note="Đã xem xét đầy đủ hồ sơ.", exact=False):
    """Mở hộp chấm của bài `title` trên trang Hội đồng của tôi, chọn mức theo LEVELS, điền nhận xét, lưu."""
    if exact:
        row = page.locator("tr").filter(has=page.get_by_text(title, exact=True)).locator("visible=true").first
    else:
        row = page.locator("tr", has_text=title).locator("visible=true").first
    btn = row.get_by_role("button", name="Chấm điểm")
    if not btn.count():
        btn = row.get_by_role("button").filter(has_text="Chấm")
    if not btn.count():
        log(f"  {title[:40]}: không có nút chấm ({row.inner_text()[:120]!r})"); return False
    page.wait_for_function("() => !document.querySelector('[role=dialog]')", timeout=10000)
    btn.first.click()
    d = page.get_by_role("dialog").filter(has_text=title[:20])
    d.wait_for(timeout=10000); time.sleep(0.8)
    names = []
    for i in d.locator('input[type="radio"]').all():
        n = i.get_attribute("name")
        if n not in names: names.append(n)
    for attempt in range(3):
        for n, k in zip(names, LEVELS[level]):
            d.locator(f'input[name="{n}"]').nth(k).check(force=True)
        time.sleep(0.4)
        if sum(1 for r in d.locator('input[type="radio"]').all() if r.is_checked()) == len(names): break
    for ta, t in zip(d.locator("textarea").all()[-3:], [note, "Cần bổ sung số liệu minh chứng.", "Đề nghị nhân rộng."]):
        ta.fill(t)
        if ta.input_value() != t: ta.fill(t)
    total = d.inner_text(); i = total.find("Tổng điểm"); summary = total[i:i+40].replace("\n", " ")
    d.get_by_role("button").filter(has_text="Lưu").first.click()
    for _ in range(30):
        time.sleep(0.5)
        if not page.get_by_role("dialog").count(): break
    still = page.get_by_role("dialog").count()
    log(f"  {title[:45]} → {level} [{summary}]" + (" (hộp chấm còn mở!)" if still else ""))
    if still:
        log("  dialog: " + page.get_by_role("dialog").inner_text()[-300:].replace("\n", " | "))
        page.keyboard.press("Escape")
    return not still

def to_my_council(page, council_name=None):
    page.goto(BASE + "/dashboard"); page.wait_for_load_state("networkidle"); time.sleep(1)
    t = page.get_by_role("tab", name="Hội đồng của tôi")
    if t.count(): t.first.click(); time.sleep(1.5)

def score_all(page, special=None, default="high"):
    """Chấm mọi dòng còn nút 'Chấm điểm' trên trang Hội đồng của tôi; special: {đoạn tên: mức}."""
    special = special or {}
    done = 0
    for _ in range(30):
        rows = [r for r in page.locator("tr").locator("visible=true").all() if r.get_by_role("button", name="Chấm điểm").count()]
        if not rows: break
        title = rows[0].locator("td").first.inner_text().strip().split("\n")[0]
        lv = next((v for k, v in special.items() if k in title), default)
        if not score_ui(page, title, lv, exact=True): break
        done += 1; time.sleep(0.5)
    return done
