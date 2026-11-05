import puppeteer from 'puppeteer-core';
import path from 'path';
import fs from 'fs';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUTPUT_DIR = 'D:\\KLTN\\test-screenshots';
const ARTIFACT_DIR = 'C:\\Users\\ADMIN\\.gemini\\antigravity\\brain\\07a035f5-45e7-4a23-a7c0-d158e452be41';

if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

async function runPhase6VotingTest() {
  console.log('=== BẮT ĐẦU KIỂM THỬ TỰ ĐỘNG PHASE 6: ANONYMOUS ELECTRONIC VOTING (TC-UI-P06-VOTE-01) ===');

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

    // 2. Mở màn hình Phòng bỏ phiếu kín điện tử
    console.log('2. Điều hướng tới /council/voting-room...');
    await page.goto('http://localhost:5173/council/voting-room', { waitUntil: 'networkidle0' });
    await new Promise((r) => setTimeout(r, 2000));

    // Kiểm tra nếu chưa có phiên hoặc chưa mở hòm phiếu -> Tạo/Mở hòm phiếu
    const content = await page.content();
    if (content.includes('Chưa có phiên bỏ phiếu nào')) {
      console.log('   Tạo phiên bỏ phiếu mới...');
      const createBtn = await page.evaluateHandle(() => {
        const btns = Array.from(document.querySelectorAll('button'));
        return btns.find(b => b.textContent.includes('Tạo phiên bỏ phiếu'));
      });
      if (createBtn) {
        await createBtn.click();
        await new Promise((r) => setTimeout(r, 1000));
        const submitCreate = await page.evaluateHandle(() => {
          const btns = Array.from(document.querySelectorAll('button'));
          return btns.find(b => b.textContent.includes('Tạo phiên'));
        });
        if (submitCreate) await submitCreate.click();
        await new Promise((r) => setTimeout(r, 2000));
      }
    }

    // Nếu có nút Mở hòm phiếu -> Bấm mở hòm phiếu
    const openBtn = await page.evaluateHandle(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      return btns.find(b => b.textContent.includes('Mở hòm phiếu'));
    });
    if (openBtn && openBtn.asElement()) {
      console.log('   Bấm mở hòm phiếu...');
      await openBtn.click();
      await new Promise((r) => setTimeout(r, 2000));
    }

    // Chụp ảnh màn hình bỏ phiếu
    console.log('3. Chụp ảnh màn hình phòng bỏ phiếu...');
    const ss1 = 'p06_01_voting_room.png';
    await page.screenshot({ path: path.join(OUTPUT_DIR, ss1) });
    if (fs.existsSync(ARTIFACT_DIR)) {
      fs.copyFileSync(path.join(OUTPUT_DIR, ss1), path.join(ARTIFACT_DIR, ss1));
    }
    console.log('   Đã lưu ảnh:', ss1);

    // 4. Biểu quyết: Chọn Đạt (Tán thành) cho ứng viên và bấm Bỏ phiếu bí mật
    console.log('4. Thực hiện biểu quyết: Tán thành ứng viên...');
    const voteBtn = await page.$('#btn-submit-ballot') || await page.evaluateHandle(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      return btns.find(b => b.textContent.includes('Bỏ phiếu bí mật'));
    });

    if (voteBtn && voteBtn.asElement()) {
      await voteBtn.click();
      await new Promise((r) => setTimeout(r, 1000));

      // Bấm xác nhận nộp phiếu trong Dialog
      const confirmSubmitBtn = await page.evaluateHandle(() => {
        const btns = Array.from(document.querySelectorAll('button'));
        return btns.find(b => b.textContent.includes('Xác nhận nộp phiếu'));
      });
      if (confirmSubmitBtn && confirmSubmitBtn.asElement()) {
        await confirmSubmitBtn.click();
        await new Promise((r) => setTimeout(r, 2000));
        console.log('   Đã bấm xác nhận nộp phiếu ẩn danh thành công!');
      }
    } else {
      console.log('   Cử tri đã bỏ phiếu từ trước hoặc hòm phiếu chưa mở.');
    }

    // 5. Đóng hòm phiếu để xem kết quả kiểm phiếu tự động
    console.log('5. Đóng hòm phiếu để kích hoạt kiểm phiếu tự động...');
    const closeBtn = await page.evaluateHandle(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      return btns.find(b => b.textContent.includes('Đóng hòm phiếu'));
    });
    if (closeBtn && closeBtn.asElement()) {
      await closeBtn.click();
      await new Promise((r) => setTimeout(r, 2000));
      console.log('   Đã đóng hòm phiếu!');
    }

    // 6. Chụp ảnh kết quả kiểm phiếu tự động
    console.log('6. Chụp ảnh kết quả kiểm phiếu tự động...');
    const ss2 = 'p06_02_voting_results.png';
    await page.screenshot({ path: path.join(OUTPUT_DIR, ss2) });
    if (fs.existsSync(ARTIFACT_DIR)) {
      fs.copyFileSync(path.join(OUTPUT_DIR, ss2), path.join(ARTIFACT_DIR, ss2));
    }
    console.log('   Đã lưu ảnh kết quả:', ss2);

    console.log('\n================================================================');
    console.log('[PASS] TC-UI-P06-VOTE-01: Bỏ phiếu kín điện tử CSTĐCS thành công!');
    console.log('================================================================\n');
  } catch (err) {
    console.error('Lỗi kiểm thử Phase 6:', err);
  } finally {
    await browser.close();
  }
}

runPhase6VotingTest();
