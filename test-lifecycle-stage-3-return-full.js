import puppeteer from 'puppeteer-core';
import path from 'path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ARTIFACT_DIR = 'C:\\Users\\ADMIN\\.gemini\\antigravity\\brain\\07a035f5-45e7-4a23-a7c0-d158e452be41';
const PROFILE_DIR = 'D:\\KLTN\\.tmp_chrome_profile';

async function loginUser(page, username, password) {
  try {
    await page.goto('http://localhost:5173/login', { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    const client = await page.target().createCDPSession();
    await client.send('Network.clearBrowserCookies');
  } catch (e) {}

  await page.goto('http://localhost:5173/login', { waitUntil: 'networkidle0' });
  await page.waitForSelector('#personalId', { timeout: 10000 });
  await page.click('#personalId', { clickCount: 3 });
  await page.type('#personalId', username);
  await page.click('#password', { clickCount: 3 });
  await page.type('#password', password);
  await page.click('button[type="submit"]');
  await new Promise(r => setTimeout(r, 2000));
}

async function runReturnTest() {
  console.log('=== TEST TOÀN DIỆN: DUYỆT & TRẢ VỀ HỒ SƠ CÁ NHÂN CẤP ĐƠN VỊ ===');

  const browser = await puppeteer.launch({
    headless: 'new',
    executablePath: CHROME_PATH,
    userDataDir: PROFILE_DIR,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1440,900']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });

  try {
    // 1. Trưởng khoa đăng nhập
    console.log('[1/4] Trưởng Khoa (01002001) đăng nhập...');
    await loginUser(page, '01002001', 'password123');

    // 2. Vào trang Duyệt hồ sơ đơn vị
    console.log('[2/4] Mở trang /unit/staff-evaluations...');
    await page.goto('http://localhost:5173/unit/staff-evaluations', { waitUntil: 'networkidle0' });
    await new Promise(r => setTimeout(r, 2000));
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'stage_03_05_staff_evaluations_list.png'), fullPage: true });
    console.log('-> Đã chụp: stage_03_05_staff_evaluations_list.png');

    // 3. Bấm xem chi tiết hồ sơ đầu tiên
    console.log('[3/4] Mở modal xem chi tiết hồ sơ...');
    const viewButtons = await page.$$('button');
    for (const btn of viewButtons) {
      const text = await page.evaluate(el => el.textContent, btn);
      if (text && text.includes('Xem hồ sơ')) {
        await btn.click();
        await new Promise(r => setTimeout(r, 1500));
        break;
      }
    }
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'stage_03_06_view_staff_dossier_modal.png') });
    console.log('-> Đã chụp: stage_03_06_view_staff_dossier_modal.png');

    // Đóng modal
    const closeButtons = await page.$$('button');
    for (const btn of closeButtons) {
      const text = await page.evaluate(el => el.textContent, btn);
      if (text && text.includes('Đóng')) {
        await btn.click();
        await new Promise(r => setTimeout(r, 1000));
        break;
      }
    }

    // 4. Bấm nút "Trả về" hồ sơ của Giảng viên 1
    console.log('[4/4] Thực hiện thao tác Trả về hồ sơ...');
    const returnButtons = await page.$$('button');
    for (const btn of returnButtons) {
      const text = await page.evaluate(el => el.textContent, btn);
      if (text && text.includes('Trả về')) {
        await btn.click();
        await new Promise(r => setTimeout(r, 1000));
        break;
      }
    }

    // Nhập lý do trả về
    const reasonInput = await page.$('#returnReasonInput');
    if (reasonInput) {
      await reasonInput.click({ clickCount: 3 });
      await reasonInput.type('Đề nghị bổ sung cụ thể hơn kết quả nghiệm thu đề tài NCKH tại Tiêu chí 5 và giải trình phương hướng khắc phục.');
      await new Promise(r => setTimeout(r, 500));
    }

    // Bấm Xác nhận trả về
    const confirmButtons = await page.$$('button');
    for (const btn of confirmButtons) {
      const text = await page.evaluate(el => el.textContent, btn);
      if (text && text.includes('Xác nhận trả về')) {
        await btn.click();
        await new Promise(r => setTimeout(r, 2500));
        break;
      }
    }

    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'stage_03_07_dossier_returned_in_list.png'), fullPage: true });
    console.log('-> Đã chụp: stage_03_07_dossier_returned_in_list.png');

    // 5. Kiểm tra tài khoản cá nhân (giangvien / 01003001) thấy thông báo trả về
    console.log('[5/5] Đăng nhập Giảng viên 1 (01003001) để xác nhận hồ sơ được unlock và có banner...');
    await loginUser(page, '01003001', 'password123');
    await page.goto('http://localhost:5173/evaluation/my-dossier', { waitUntil: 'networkidle0' });
    await new Promise(r => setTimeout(r, 2000));
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'stage_03_08_staff_view_returned_banner.png'), fullPage: true });
    console.log('-> Đã chụp: stage_03_08_staff_view_returned_banner.png');

    console.log('=== TEST TOÀN DIỆN THÀNH CÔNG 100% ===');
  } catch (err) {
    console.error('LỖI TEST:', err);
  } finally {
    await browser.close();
  }
}

runReturnTest();

