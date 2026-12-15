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
// one tracking-only innovation, listed only in the "Không chấm điểm" tabs
rows.push({ ...rows[1], id: "idea-tracking", innovationName: "Innovation TRACKING", isScore: false });

// mirror of InnovationListStage (server): the tabs of each page
const STAGES = {
  department: {
    "khoa-pending": ["SUBMITTED", "PENDING_KHOA_REVIEW"],
    forwarded: ["KHOA_APPROVED", "PENDING_TRUONG_REVIEW", "TRUONG_APPROVED", "TRUONG_REJECTED", "FINAL_APPROVED"],
    "khoa-rejected": ["KHOA_REJECTED"],
    tracking: null,
  },
  all: {
    "khoa-stage": ["SUBMITTED", "PENDING_KHOA_REVIEW"],
    "truong-pending": ["KHOA_APPROVED", "PENDING_TRUONG_REVIEW"],
    "awaiting-publication": ["TRUONG_APPROVED"],
    recognized: ["FINAL_APPROVED"],
    rejected: ["KHOA_REJECTED", "TRUONG_REJECTED"],
    tracking: null,
  },
};
const LABELS = {
  "khoa-pending": "Chờ khoa duyệt", forwarded: "Đã chuyển Trường", "khoa-rejected": "Khoa từ chối", tracking: "Không chấm điểm",
  "khoa-stage": "Đang ở cấp Khoa", "truong-pending": "Chờ trường duyệt", "awaiting-publication": "Trường đạt – chờ công bố",
  recognized: "Đã công nhận", rejected: "Bị từ chối",
};
const inStage = (scope, stage, row) => row.status !== "DRAFT"
  && (STAGES[scope][stage] === null ? !row.isScore : row.isScore && STAGES[scope][stage].includes(row.status));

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
    const scope = url.pathname.split("/")[3];
    if (url.pathname.endsWith("/users/my-info")) result = { id: "author", personalId: "author", fullName: "Test Author", departmentName: "Khoa CNTT", roles };
    else if (url.pathname.endsWith("/stage-counts")) {
      result = Object.fromEntries(Object.keys(STAGES[scope]).map(stage => [stage, rows.filter(row => inStage(scope, stage, row)).length]));
    } else if (["/api/innovations", "/api/innovations/department", "/api/innovations/all"].includes(url.pathname)) {
      listRequests.push(url);
      const status = url.searchParams.get("status");
      const stage = url.searchParams.get("stage");
      const keyword = url.searchParams.get("keyword") || "";
      const content = rows.filter(row => (stage ? inStage(scope, stage, row) : row.isScore)
        && (!status || row.status === status) && row.innovationName.includes(keyword));
      result = { content, totalElements: content.length, totalPages: content.length ? 1 : 0, hasNext: false };
    } else if (url.pathname.endsWith("/departments/all") || url.pathname.endsWith("/innovations/review-progress")) result = [];
    await route.fulfill({ json: { code: 1000, result } });
  });

  // author's own list: every status, including drafts, with a status filter
  for (const path of ["/innovations"]) {
    await page.goto(base + path);
    await page.locator("tbody tr").nth(8).waitFor();
    const colors = [];
    for (const [, label] of states) {
      const badge = page.locator("tbody").getByText(label, { exact: true });
      await badge.waitFor();
      colors.push(await badge.evaluate(el => getComputedStyle(el).backgroundColor));
    }
    // UI_RULES: colour follows the status family (pending = amber, rejected = red, done = emerald)
    assert.ok(colors.every(color => color && color !== "rgba(0, 0, 0, 0)"), `${path}: every status badge needs a background`);
    const family = Object.fromEntries(states.map(([status], i) => [status, colors[i]]));
    assert.equal(family.KHOA_REJECTED, family.TRUONG_REJECTED, `${path}: rejections share the rejected colour`);
    assert.notEqual(family.FINAL_APPROVED, family.TRUONG_APPROVED, `${path}: recognized differs from awaiting publication`);
    if (path === "/innovations") {
      for (const [status, label] of states) {
        await page.getByRole("combobox").filter({ hasText: /Tất cả trạng thái|Bản nháp|Đã nộp|Chờ|Khoa|Trường|Đã công nhận/ }).first().click();
        await page.getByRole("option", { name: label, exact: true }).first().click();
        await page.waitForFunction(expected => {
          const list = document.querySelectorAll("tbody tr");
          return list.length === 1 && list[0].textContent.includes(`Innovation ${expected}`);
        }, status);
        assert.equal(listRequests.at(-1).searchParams.get("status"), status);
      }
    }
    console.log(`PASS ${path}: 9 badges`);
  }

  // faculty and school lists: disjoint tabs, every non-draft innovation in exactly one tab, drafts nowhere
  for (const [path, scope] of [["/faculty/innovations", "department"], ["/admin/innovations", "all"]]) {
    await page.goto(base + path);
    const seen = new Map();
    for (const stage of Object.keys(STAGES[scope])) {
      const expected = rows.filter(row => inStage(scope, stage, row));
      await page.getByRole("tab", { name: new RegExp(`^${LABELS[stage]}`) }).click();
      for (let i = 0; i < 100 && listRequests.at(-1)?.searchParams.get("stage") !== stage; i++) await page.waitForTimeout(50);
      if (expected.length) await page.locator("tbody").getByText(expected[0].innovationName, { exact: true }).waitFor();
      else await page.getByText("Chưa có sáng kiến ở mục").waitFor();
      assert.equal(listRequests.at(-1).searchParams.get("stage"), stage, `${path}: tab requests its stage`);
      const names = await page.locator("tbody tr").allTextContents();
      for (const row of expected) {
        assert.ok(names.some(text => text.includes(row.innovationName)), `${path}/${stage}: missing ${row.innovationName}`);
        assert.ok(!seen.has(row.id), `${path}: ${row.innovationName} listed in ${seen.get(row.id)} and ${stage}`);
        seen.set(row.id, stage);
      }
      assert.ok(!names.some(text => text.includes("Innovation DRAFT")), `${path}/${stage}: drafts must not be listed`);
    }
    assert.equal(seen.size, rows.filter(row => row.status !== "DRAFT").length, `${path}: every listed innovation is in one tab`);
    console.log(`PASS ${path}: ${Object.keys(STAGES[scope]).length} disjoint tabs, no drafts`);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}
