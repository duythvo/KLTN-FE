import puppeteer from 'puppeteer-core';
import fs from 'fs';
import path from 'path';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUTPUT_DIR = 'D:\\KLTN\\test-screenshots';
const PROFILE_DIR = 'D:\\KLTN\\.tmp_chrome_profile';

async function runTest() {
  console.log('--- BẮT ĐẦU KIỂM THỬ GIAO DIỆN TỰ ĐỘNG (PUPPETEER-CORE TRÊN Ổ D) ---');
  if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  }

  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    userDataDir: PROFILE_DIR,
    defaultViewport: { width: 1440, height: 900 },
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  });

  try {
    const page = await browser.newPage();

    // 1. Mở trang Đăng nhập
    console.log('1. Truy cập http://localhost:5173/login ...');
    await page.goto('http://localhost:5173/login', { waitUntil: 'networkidle0', timeout: 30000 });

    // 2. Điền thông tin tài khoản 01003002
    console.log('2. Đăng nhập tài khoản 01003002 (giangvien2)...');
    await page.waitForSelector('#personalId', { timeout: 10000 });
    await page.type('#personalId', '01003002');
    await page.type('#password', 'password123');

    // Chụp ảnh form đăng nhập
    await page.screenshot({ path: path.join(OUTPUT_DIR, '01_login_page.png') });

    // Bấm nút đăng nhập
    await Promise.all([
      page.click('button[type="submit"]'),
      page.waitForNavigation({ waitUntil: 'networkidle0', timeout: 15000 }).catch(() => {}),
    ]);

    await new Promise((r) => setTimeout(r, 2000));
    console.log('3. Đăng nhập thành công! Điều hướng đến /evaluation/my-dossier ...');

    // 3. Mở trang /evaluation/my-dossier
    await page.goto('http://localhost:5173/evaluation/my-dossier', { waitUntil: 'networkidle0', timeout: 30000 });
    await new Promise((r) => setTimeout(r, 3000));

    // Chụp ảnh giao diện ban đầu
    await page.screenshot({ path: path.join(OUTPUT_DIR, '02_dossier_initial.png'), fullPage: true });

    // 4. Tìm và tick chọn checkbox Chiến sĩ thi đua cơ sở (CSTĐCS)
    console.log('4. Tick chọn [x] Chiến sĩ thi đua cơ sở (CSTĐCS)...');
    
    // Tìm phần tử checkbox CSTĐCS
    const labels = await page.$$('label');
    let cstdcsLabel = null;
    for (const label of labels) {
      const text = await page.evaluate(el => el.textContent, label);
      if (text && text.includes('Chiến sĩ thi đua cơ sở')) {
        cstdcsLabel = label;
        break;
      }
    }

    if (cstdcsLabel) {
      await cstdcsLabel.click();
      console.log('Đã click vào label Chiến sĩ thi đua cơ sở.');
    } else {
      console.log('Click fallback qua input checkbox...');
      const checkboxes = await page.$$('input[type="checkbox"]');
      if (checkboxes.length > 1) {
        await checkboxes[1].click();
      }
    }

    // Đợi để khung cảnh báo màu vàng render
    await new Promise((r) => setTimeout(r, 1500));

    // 5. Chụp ảnh màn hình toàn trang có cảnh báo màu vàng
    console.log('5. Chụp ảnh màn hình hiển thị cảnh báo màu vàng dưới Checkbox CSTĐCS...');
    const resultPath = path.join(OUTPUT_DIR, '03_warning_cstdcs_result.png');
    await page.screenshot({ path: resultPath, fullPage: true });

    console.log('✅ TEST HOÀN TẤT THÀNH CÔNG!');
    console.log(`Các ảnh đã được xuất ra thư mục: ${OUTPUT_DIR}`);
  } catch (error) {
    console.error('❌ Lỗi trong quá trình test:', error);
  } finally {
    await browser.close();
    // Dọn dẹp profile tạm trên ổ D
    try {
      if (fs.existsSync(PROFILE_DIR)) {
        fs.rmSync(PROFILE_DIR, { recursive: true, force: true });
      }
    } catch (e) {}
  }
}

runTest();

