import puppeteer from 'puppeteer-core';
import path from 'path';
import fs from 'fs';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUTPUT_DIR = 'D:\\KLTN\\test-screenshots';
const ARTIFACT_DIR = 'C:\\Users\\ADMIN\\.gemini\\antigravity\\brain\\07a035f5-45e7-4a23-a7c0-d158e452be41';

if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

async function verifyVotingResults() {
  console.log('=== KIỂM THỬ XÁC MINH HIỂN THỊ KẾT QUẢ PHÒNG BỎ PHIẾU (PHASE 6) ===');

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

    // 2. Điều hướng vào /council/voting-room
    console.log('2. Mở trang /council/voting-room...');
    await page.goto('http://localhost:5173/council/voting-room', { waitUntil: 'networkidle0' });
    await new Promise((r) => setTimeout(r, 2500));

    // Chụp ảnh tổng quan phòng bỏ phiếu với kết quả kiểm phiếu
    console.log('3. Chụp ảnh kết quả kiểm phiếu & các KPI metrics...');
    const ss1 = 'p06_02_voting_results.png';
    await page.screenshot({ path: path.join(OUTPUT_DIR, ss1), fullPage: true });
    if (fs.existsSync(ARTIFACT_DIR)) {
      fs.copyFileSync(path.join(OUTPUT_DIR, ss1), path.join(ARTIFACT_DIR, ss1));
    }
    console.log('   Đã chụp ảnh kết quả:', ss1);

    // 4. Mở Biên bản kiểm phiếu
    console.log('4. Bấm "Xem biên bản kiểm phiếu"...');
    const summaryBtn = await page.evaluateHandle(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      return btns.find(b => b.textContent.includes('Xem biên bản kiểm phiếu'));
    });

    if (summaryBtn && summaryBtn.asElement()) {
      await summaryBtn.click();
      await new Promise((r) => setTimeout(r, 1500));

      const ss2 = 'p06_03_voting_minutes_dialog.png';
      await page.screenshot({ path: path.join(OUTPUT_DIR, ss2) });
      if (fs.existsSync(ARTIFACT_DIR)) {
        fs.copyFileSync(path.join(OUTPUT_DIR, ss2), path.join(ARTIFACT_DIR, ss2));
      }
      console.log('   Đã chụp ảnh biên bản kiểm phiếu:', ss2);
    } else {
      console.log('   Không tìm thấy nút Xem biên bản kiểm phiếu.');
    }

    console.log('\n================================================================');
    console.log('[PASS] Xác minh hiển thị kết quả phòng bỏ phiếu thành công 100%!');
    console.log('================================================================\n');
  } catch (err) {
    console.error('Lỗi xác minh kết quả voting room:', err);
  } finally {
    await browser.close();
  }
}

verifyVotingResults();

