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

async function runStage3Test() {
  console.log('=== BẮT ĐẦU TEST CHẶNG 3: BÌNH XÉT & ĐÁNH GIÁ CẤP ĐƠN VỊ / KHOA ===');

  const browser = await puppeteer.launch({
    headless: 'new',
    executablePath: CHROME_PATH,
    userDataDir: PROFILE_DIR,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1440,900']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });

  try {
    // -------------------------------------------------------------
    // 1. ĐĂNG NHẬP VỚI TƯ CÁCH TRƯỞNG KHOA / QUẢN TRỊ ĐƠN VỊ (qtv_khoa / 01002001)
    // -------------------------------------------------------------
    console.log('[1/3] Đăng nhập tài khoản Quản trị đơn vị (01002001)...');
    await loginUser(page, '01002001', 'password123');

    // -------------------------------------------------------------
    // 2. MÀN HÌNH ĐÁNH GIÁ CHẤT LƯỢNG ĐƠN VỊ (/unit/quality-evaluation)
    // -------------------------------------------------------------
    console.log('[2/3] Kiểm tra Đánh giá chất lượng đơn vị (Mẫu 06, 07, 08)...');
    await page.goto('http://localhost:5173/unit/quality-evaluation', { waitUntil: 'networkidle0' });
    await new Promise(r => setTimeout(r, 2000));

    // Điền nội dung Mẫu 06 tóm tắt báo cáo
    const reportSummary = await page.$('textarea');
    if (reportSummary) {
      await reportSummary.click({ clickCount: 3 });
      await reportSummary.type('Khoa Công nghệ Thông tin hoàn thành 100% nhiệm vụ đào tạo, NCKH và hợp tác doanh nghiệp năm học 2026-2027.');
    }

    // Chuyển sang Tab Mẫu 07 (Tự chấm điểm)
    const tabs = await page.$$('button[role="tab"]');
    for (const tab of tabs) {
      const text = await page.evaluate(el => el.textContent, tab);
      if (text && text.includes('Mẫu 07')) {
        await tab.click();
        await new Promise(r => setTimeout(r, 1000));
        break;
      }
    }

    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'stage_03_01_unit_quality_eval.png'), fullPage: true });
    console.log('-> Đã chụp: stage_03_01_unit_quality_eval.png');

    // -------------------------------------------------------------
    // 3. MÀN HÌNH BÌNH XÉT THI ĐUA & TRẦN 15% CSTĐCS (/unit/emulation-proposal)
    // -------------------------------------------------------------
    console.log('[3/3] Kiểm tra Bình xét thi đua & Trần 15% CSTĐCS...');
    await page.goto('http://localhost:5173/unit/emulation-proposal', { waitUntil: 'networkidle0' });
    await new Promise(r => setTimeout(r, 2500));

    // Nhập số tờ trình & biên bản
    const inputs = await page.$$('input[type="text"]');
    if (inputs.length >= 2) {
      await inputs[0].click({ clickCount: 3 });
      await inputs[0].type('01/TTr-CNTT');
    }

    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'stage_03_02_unit_emulation_proposal.png'), fullPage: true });
    console.log('-> Đã chụp: stage_03_02_unit_emulation_proposal.png');

    console.log('=== HOÀN TẤT TEST CHẶNG 3 THÀNH CÔNG ===');
  } catch (err) {
    console.error('LỖI TEST CHẶNG 3:', err);
  } finally {
    await browser.close();
  }
}

runStage3Test();

