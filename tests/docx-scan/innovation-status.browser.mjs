import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createServer } from "vite";

const states = [
  ["DRAFT", "Bản nháp"], ["SUBMITTED", "Đã nộp"],
  ["PENDING_KHOA_REVIEW", "Chờ khoa duyệt"], ["KHOA_APPROVED", "Khoa đã duyệt"], ["KHOA_REJECTED", "Khoa từ chối"],
  ["PENDING_TRUONG_REVIEW", "Chờ trường duyệt"], ["TRUONG_APPROVED", "Trường đạt – chờ công bố"],
  ["TRUONG_REJECTED", "Trường từ chối"], ["FINAL_APPROVED", "Đã công nhận"],
];
const rows = states.map(([status], index) => ({
  id: `idea-${index}`, innovationName: `Innovation ${status}`, status, isScore: true,
  createdAt: "2026-11-01T00:00:00Z", authorName: "Test Author", createdBy: "author",
  innovationRoundResponse: { id: "round", name: "Test round" },
}));
const roles = ["GIANG_VIEN", "QUAN_TRI_VIEN_KHOA", "QUAN_TRI_VIEN_QLKH_HTQT", "QUAN_TRI_VIEN_HE_THONG"].map(name => ({ name }));
const server = await createServer({ server: { host: "127.0.0.1", port: 0 }, logLevel: "error" });
let browser;
try {
  await server.listen();
  const base = `http://127.0.0.1:${server.httpServer.address().port}`;
  browser = await chromium.launch({ headless: true, channel: process.env.BROWSER_CHANNEL || "msedge" });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.addInitScript(() => localStorage.setItem("kltn_token", "status-fixture"));
  const listRequests = [];
  await page.route(/https?:\/\/(localhost|127\.0\.0\.1):8080\//, async route => {
    const url = new URL(route.request().url());
    let result = { content: [], totalElements: 0, totalPages: 0 };
    if (url.pathname.endsWith("/users/my-info")) result = { id: "author", personalId: "author", fullName: "Test Author", roles };
    else if (["/api/innovations", "/api/innovations/department", "/api/innovations/all"].includes(url.pathname)) {
      listRequests.push(url);
      const status = url.searchParams.get("status");
      const keyword = url.searchParams.get("keyword") || "";
      const content = rows.filter(row => (!status || row.status === status) && row.innovationName.includes(keyword));
      result = { content, totalElements: content.length, totalPages: content.length ? 1 : 0, hasNext: false };
    } else if (url.pathname.endsWith("/departments/all") || url.pathname.endsWith("/innovations/review-progress")) result = [];
    await route.fulfill({ json: { code: 1000, result } });
  });

  for (const path of ["/innovations", "/faculty/innovations", "/admin/innovations", "/dashboard"]) {
    await page.goto(base + path);
    await page.locator("tbody tr").nth(8).waitFor();
    const colors = [];
    for (const [, label] of states) {
      const badge = page.locator("tbody").getByText(label, { exact: true });
      await badge.waitFor();
      colors.push(await badge.evaluate(el => getComputedStyle(el).backgroundColor));
    }
    // UI_RULES: colour follows the status family (pending = amber, rejected = red, done = emerald);
    // the label carries the exact status, so labels must be distinct and every badge coloured.
    assert.equal(new Set(states.map(([, label]) => label)).size, states.length, `${path}: each status needs a distinct label`);
    assert.ok(colors.every(color => color && color !== "rgba(0, 0, 0, 0)"), `${path}: every status badge needs a background`);
    const family = Object.fromEntries(states.map(([status], i) => [status, colors[i]]));
    assert.equal(family.KHOA_REJECTED, family.TRUONG_REJECTED, `${path}: rejections share the rejected colour`);
    assert.notEqual(family.FINAL_APPROVED, family.TRUONG_APPROVED, `${path}: recognized differs from awaiting publication`);

    for (const [status, label] of states) {
      const trigger = page.getByRole("combobox").filter({ hasText: /Tất cả trạng thái|Bản nháp|Đã nộp|Chờ khoa duyệt|Khoa đã duyệt|Khoa từ chối|Chờ trường duyệt|Trường đạt – chờ công bố|Trường từ chối|Đã công nhận|Hồ sơ đã nộp có chấm điểm|Chờ xử lý tại Khoa|Chờ phiếu Trường|Khoa từ chối|Trường từ chối/ }).first();
      await trigger.click();
      // the faculty/admin lists also offer the dashboard's processing-step filters next to the statuses
      const options = await page.getByRole("option").allTextContents();
      for (const [, name] of states) assert.ok(options.includes(name), `${path}: filter is missing "${name}"`);
      await page.getByRole("option", { name: label, exact: true }).first().click();
      await page.waitForFunction(expected => {
        const rows = document.querySelectorAll("tbody tr");
        return rows.length === 1 && rows[0].textContent.includes(`Innovation ${expected}`);
      }, status);
      assert.equal(listRequests.at(-1).searchParams.get("status"), status);
    }

    const search = page.locator("main input").first();
    await search.fill("does-not-exist");
    await search.press("Enter");
    await page.waitForFunction(() => !document.querySelector("tbody")?.textContent.includes("Innovation FINAL_APPROVED"));
    assert.equal(listRequests.at(-1).searchParams.get("status"), "FINAL_APPROVED");
    assert.equal(listRequests.at(-1).searchParams.get("keyword"), "does-not-exist");
    console.log(`PASS ${path}: 9 badges, 9 filters, keyword + status`);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}
