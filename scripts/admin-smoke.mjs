import { createRequire } from "node:module";
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
const require = createRequire(
  process.env.ADMIN_PLAYWRIGHT_REQUIRE_FROM || import.meta.url,
);
const { chromium } = require("playwright");
const base = process.env.ADMIN_UI_URL || "http://localhost:15173";
const api = process.env.ADMIN_API_URL || "http://localhost:18086";
const username = process.env.ADMIN_LOGIN;
const password = process.env.ADMIN_PASSWORD;
if (!username || !password)
  throw new Error(
    "Set ADMIN_LOGIN and ADMIN_PASSWORD for a disposable test database",
  );
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  acceptDownloads: true,
  viewport: { width: 1440, height: 1000 },
});
const page = await context.newPage();
const pageErrors = [];
page.on("pageerror", (error) => pageErrors.push(error.message));
await mkdir("artifacts/admin", { recursive: true });
const stamp = Date.now();
const login = `browser-${stamp}`;
const secret = "Browser@12345";
const results = [];
const check = (label) => {
  results.push(label);
  console.log(`PASS ${label}`);
};

async function submitAndWait(method, url, click) {
  const response = page.waitForResponse(
    (r) => r.request().method() === method && r.url().endsWith(url),
  );
  await click();
  const result = await response;
  assert.ok(
    result.ok(),
    `${method} ${url}: ${result.status()} ${await result.text()}`,
  );
  return result.json();
}

try {
  await page.goto(`${base}/login`);
  await page.locator("#personalId").fill(username);
  await page.locator("#password").fill(password);
  await page.locator("#login-submit").click();
  await page.waitForURL("**/dashboard");
  await page.goto(`${base}/users`);
  await page.locator("#btn-create-user").click();
  let dialog = page.getByRole("dialog");
  await dialog.locator("#personalId").fill(login);
  await dialog.locator("#fullName").fill("Kiểm thử quản trị trình duyệt");
  await dialog.locator("#email").fill(`${login}@example.invalid`);
  await dialog.locator("#password").fill(secret);
  await dialog.locator("#create-role").selectOption("GIANG_VIEN");
  const departmentOptions = await dialog
    .locator("#create-department option")
    .count();
  if (departmentOptions > 1)
    await dialog.locator("#create-department").selectOption({ index: 1 });
  const created = await submitAndWait("POST", "/users", () =>
    dialog.getByRole("button", { name: "Tạo tài khoản", exact: true }).click(),
  );
  const id = created.result.id;
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await page.locator("#user-search").fill(login);
  await page.locator("#user-search").press("Enter");
  const row = page.getByRole("row").filter({ hasText: login });
  await row.waitFor();
  assert.match(await row.innerText(), /Hoạt động/);
  if (created.result.departmentName) {
    await page.getByRole("combobox").nth(0).click();
    await page.getByRole("option", { name: created.result.departmentName, exact: true }).click();
    await row.waitFor();
    await page.getByRole("combobox").nth(0).click();
    await page.getByRole("option", { name: "Tất cả đơn vị (Khoa)", exact: true }).click();
  }
  check("Cấp tài khoản kèm đơn vị và vai trò; tìm kiếm tài khoản");
  await row.locator('button[title="Chỉnh sửa thông tin"]').click();
  dialog = page.getByRole("dialog");
  await dialog.locator("#edit-fullName").fill("Đã sửa thông tin quản trị");
  await dialog.getByRole("checkbox", { name: "Người dùng (USER)", exact: true }).check();
  await submitAndWait("PUT", `/users/${id}`, () =>
    dialog.getByRole("button", { name: "Lưu thay đổi" }).click(),
  );
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await row.getByText("Đã sửa thông tin quản trị", { exact: true }).waitFor();
  check("Cập nhật tài khoản và vai trò");
  await row.getByRole("button", { name: `Khóa ${login}`, exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Hủy", exact: true })
    .click();
  await row.getByRole("button", { name: `Khóa ${login}`, exact: true }).click();
  await submitAndWait("PUT", `/admin/users/${id}/status`, () =>
    page
      .getByRole("dialog")
      .getByRole("button", { name: "Xác nhận", exact: true })
      .click(),
  );
  await row.getByText("Đã khóa", { exact: true }).waitFor();
  await row
    .getByRole("button", { name: `Mở khóa ${login}`, exact: true })
    .click();
  await submitAndWait("PUT", `/admin/users/${id}/status`, () =>
    page
      .getByRole("dialog")
      .getByRole("button", { name: "Xác nhận", exact: true })
      .click(),
  );
  await row.getByText("Hoạt động", { exact: true }).waitFor();
  check("Hủy xác nhận, khóa và mở khóa tài khoản");
  await row.getByRole("button", { name: `Cấp lại mật khẩu ${login}` }).click();
  dialog = page.getByRole("dialog");
  await dialog.getByLabel("Mật khẩu mới", { exact: true }).fill("Reset@12345");
  await dialog
    .getByLabel("Nhập lại mật khẩu", { exact: true })
    .fill("Mismatch@12345");
  await dialog.getByRole("button", { name: "Xác nhận", exact: true }).click();
  await dialog
    .getByRole("alert")
    .getByText("Mật khẩu xác nhận chưa khớp")
    .waitFor();
  await dialog
    .getByLabel("Nhập lại mật khẩu", { exact: true })
    .fill("Reset@12345");
  await submitAndWait("PUT", `/admin/users/${id}/password`, () =>
    dialog.getByRole("button", { name: "Xác nhận", exact: true }).click(),
  );
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  const loggedIn = await context.request.post(`${api}/auth/token`, {
    data: { personalId: login, password: "Reset@12345" },
  });
  assert.ok(loggedIn.ok());
  check("Xác nhận mật khẩu và đăng nhập bằng mật khẩu cấp lại");
  await page.screenshot({
    path: "artifacts/admin/users-desktop.png",
    fullPage: true,
  });
  await page.goto(`${base}/system-backup`);
  await page
    .getByRole("heading", { name: "Sao lưu và nhật ký hệ thống" })
    .waitFor();
  await page.getByText("Hướng dẫn khôi phục", { exact: true }).click();
  for (const type of ["DATABASE", "STORAGE", "FULL"]) {
    await page.locator("#backup-type").selectOption(type);
    const note = `browser-proof-${type}-${stamp}`;
    await page.locator("#backup-note").fill(note);
    const job = await submitAndWait("POST", "/admin/backups", () =>
      page
        .getByRole("button", { name: "Tạo bản sao lưu", exact: true })
        .click(),
    );
    const backupRow = page.getByRole("row").filter({ hasText: note });
    await backupRow
      .getByText("Hoàn tất", { exact: true })
      .waitFor({ timeout: 45_000 });
    await backupRow.getByText("SHA-256", { exact: true }).click();
    const download = page.waitForEvent("download");
    await backupRow
      .getByRole("button", { name: `Tải ${job.result.name}` })
      .click();
    const file = await download;
    const path = `artifacts/admin/${type.toLowerCase()}.zip`;
    await file.saveAs(path);
    const bytes = await readFile(path);
    assert.equal(bytes.subarray(0, 2).toString(), "PK");
    await page.reload();
    await backupRow.getByText("Hoàn tất", { exact: true }).waitFor();
    await backupRow
      .getByRole("button", { name: `Xóa ${job.result.name}` })
      .click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Hủy", exact: true })
      .click();
    await backupRow
      .getByRole("button", { name: `Xóa ${job.result.name}` })
      .click();
    await submitAndWait("DELETE", `/admin/backups/${job.result.id}`, () =>
      page
        .getByRole("dialog")
        .getByRole("button", { name: "Xóa bản sao lưu", exact: true })
        .click(),
    );
    await backupRow.waitFor({ state: "hidden" });
    check(`Sao lưu ${type}, kiểm tra ZIP, tải, lưu sau reload, hủy và xóa`);
  }
  await page
    .getByRole("button", { name: "Nhật ký quản trị", exact: true })
    .click();
  await page
    .getByRole("cell", { name: "Xóa bản sao lưu", exact: true })
    .first()
    .waitFor();
  await page.screenshot({
    path: "artifacts/admin/audit-desktop.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Bản sao lưu", exact: true }).click();
  await page.getByRole("button", { name: "Làm mới", exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "artifacts/admin/backups-mobile.png",
    fullPage: true,
  });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  assert.equal(
    overflow,
    false,
    "Mobile viewport should not overflow horizontally",
  );
  check("Nhật ký quản trị, làm mới và giao diện 390px");
  await page.route("**/admin/backups?*", (route) =>
    route.fulfill({
      status: 503,
      contentType: "application/json",
      body: '{"message":"Test connection failure"}',
    }),
  );
  await page.reload();
  await page
    .getByRole("alert")
    .getByText("Test connection failure", { exact: false })
    .waitFor({ timeout: 30_000 });
  await page.unroute("**/admin/backups?*");
  await page.getByRole("button", { name: "Thử lại", exact: true }).click();
  await page
    .getByRole("button", { name: "Tạo bản sao lưu", exact: true })
    .waitFor();
  check("Lỗi kết nối có thông báo và nút thử lại");
  const lecturerToken = (await loggedIn.json()).result.token;
  await page.evaluate(
    (token) => localStorage.setItem("kltn_token", token),
    lecturerToken,
  );
  await page.goto(`${base}/system-backup`);
  await page.waitForURL("**/dashboard");
  await page.goto(`${base}/users`);
  await page.waitForURL("**/dashboard");
  check("Người dùng thường bị chặn khi mở trực tiếp trang quản trị");
  assert.deepEqual(pageErrors, []);
  await writeFile(
    "artifacts/admin/results.json",
    JSON.stringify({ results, pageErrors }, null, 2),
  );
} finally {
  await browser.close();
}
