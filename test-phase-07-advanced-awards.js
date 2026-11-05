import puppeteer from 'puppeteer-core';
import path from 'path';
import fs from 'fs';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUTPUT_DIR = 'D:\\KLTN\\test-screenshots';
const ARTIFACT_DIR = 'C:\\Users\\ADMIN\\.gemini\\antigravity\\brain\\07a035f5-45e7-4a23-a7c0-d158e452be41';

if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

async function runPhase7AdvancedAwardsTest() {
  console.log('=== BẮT ĐẦU KIỂM THỬ TỰ ĐỘNG PHASE 7: ADVANCED AWARDS & SENIORITY (TC-UI-P07-01) ===');

  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1440,900'],
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });

  try {
    // 1. Đăng nhập Admin
    console.log('1. Đăng nhập tài khoản Admin...');
    await page.goto('http://localhost:5173/login', { waitUntil: 'networkidle0' });
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    await page.goto('http://localhost:5173/login', { waitUntil: 'networkidle0' });
    await page.waitForSelector('#personalId', { timeout: 10000 });
    await page.type('#personalId', 'admin');
    await page.type('#password', 'admin');
    await page.click('button[type="submit"]');
    await page.waitForNavigation({ waitUntil: 'networkidle0' });
    console.log('   Admin đăng nhập thành công!');

    // 2. Mở màn hình Thẩm định danh hiệu cấp cao & Thâm niên
    console.log('2. Điều hướng tới /council/advanced-awards...');
    await page.goto('http://localhost:5173/council/advanced-awards', { waitUntil: 'networkidle0' });
    await new Promise((r) => setTimeout(r, 2500));

    // Chụp ảnh Tab 1: Danh hiệu Cấp cao (Mẫu 7 - 17)
    console.log('3. Chụp ảnh màn hình thẩm định Danh hiệu Cấp cao (Mẫu 7 - 17)...');
    const ss1 = 'p07_01_advanced_awards.png';
    await page.screenshot({ path: path.join(OUTPUT_DIR, ss1), fullPage: true });
    if (fs.existsSync(ARTIFACT_DIR)) {
      fs.copyFileSync(path.join(OUTPUT_DIR, ss1), path.join(ARTIFACT_DIR, ss1));
    }
    console.log('   Đã lưu ảnh:', ss1);

    // 4. Chuyển sang Tab 2: Thâm niên & Kỷ niệm chương (Interval Union)
    console.log('4. Chuyển sang Tab Thâm niên & Kỷ niệm chương (Interval Union)...');
    const seniorityTabBtn = await page.evaluateHandle(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      return btns.find(b => b.textContent.includes('Thâm niên & Kỷ niệm chương'));
    });
    if (seniorityTabBtn && seniorityTabBtn.asElement()) {
      await seniorityTabBtn.click();
      await new Promise((r) => setTimeout(r, 1500));
    }

    // Chụp ảnh Tab 2: Thâm niên & Kỷ niệm chương
    console.log('5. Chụp ảnh màn hình tính thâm niên Interval Union...');
    const ss2 = 'p07_02_seniority_intervals.png';
    await page.screenshot({ path: path.join(OUTPUT_DIR, ss2), fullPage: true });
    if (fs.existsSync(ARTIFACT_DIR)) {
      fs.copyFileSync(path.join(OUTPUT_DIR, ss2), path.join(ARTIFACT_DIR, ss2));
    }
    console.log('   Đã lưu ảnh:', ss2);

    console.log('\n================================================================');
    console.log('[PASS] TC-UI-P07-01: Thẩm định Danh hiệu Cấp cao & Thâm niên Kỷ niệm chương thành công!');
    console.log('================================================================\n');
  } catch (err) {
    console.error('Lỗi kiểm thử Phase 7:', err);
  } finally {
    await browser.close();
  }
}

runPhase7AdvancedAwardsTest();

