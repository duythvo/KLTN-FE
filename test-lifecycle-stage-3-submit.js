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

async function runStage3Submit() {
  console.log('=== TEST CHẶNG 3: SUBMIT HỒ SƠ THI ĐUA ĐƠN VỊ VỚI SOFT-BLOCK GIẢI TRÌNH ===');

  const browser = await puppeteer.launch({
    headless: 'new',
    executablePath: CHROME_PATH,
    userDataDir: PROFILE_DIR,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1440,1200']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 1200 });

  try {
    await loginUser(page, '01002001', 'password123');
    await page.goto('http://localhost:5173/unit/emulation-proposal', { waitUntil: 'networkidle0' });
    await new Promise(r => setTimeout(r, 2000));

    // 1. Nhập thông tin Tờ trình & Biên bản
    const proposalInputs = await page.$$('input[placeholder*="TTr"]');
    if (proposalInputs.length > 0) {
      await proposalInputs[0].click({ clickCount: 3 });
      await proposalInputs[0].type('25/TTr-FIT');
    }

    const minutesInputs = await page.$$('input[placeholder*="BB"]');
    if (minutesInputs.length > 0) {
      await minutesInputs[0].click({ clickCount: 3 });
      await minutesInputs[0].type('12/BB-FIT');
    }

    // 2. Nhập URL bản scan
    const scanInputs = await page.$$('input[placeholder*="storage.iuh.edu.vn"]');
    for (const inp of scanInputs) {
      await inp.click({ clickCount: 3 });
      await inp.type('https://storage.iuh.edu.vn/signed_document_scan.pdf');
    }

    // 3. Tích giải trình đặc cách nếu vượt trần
    const checkboxes = await page.$$('input[type="checkbox"]');
    for (const cb of checkboxes) {
      const parentText = await page.evaluate(el => el.parentElement?.textContent, cb);
      if (parentText && parentText.includes('giải trình đặc cách')) {
        const isChecked = await page.evaluate(el => el.checked, cb);
        if (!isChecked) {
          await cb.click();
          await new Promise(r => setTimeout(r, 500));
        }
        break;
      }
    }

    // Nhập lý do giải trình
    const textareas = await page.$$('textarea');
    for (const ta of textareas) {
      const ph = await page.evaluate(el => el.getAttribute('placeholder'), ta);
      if (ph && ph.includes('Nêu rõ lý do đặc cách')) {
        await ta.click({ clickCount: 3 });
        await ta.type('Khoa Công nghệ Thông tin đề xuất đặc cách cho TS. Nguyễn Văn Giảng do có sáng kiến cấp trường đạt xuất sắc và bài báo khoa học quốc tế Scopus Q1.');
        break;
      }
    }

    // 4. Nhấn nút Nộp chính thức
    const buttons = await page.$$('button');
    for (const btn of buttons) {
      const text = await page.evaluate(el => el.textContent, btn);
      if (text && text.includes('Nộp chính thức gói hồ sơ')) {
        console.log('-> Bấm nút: Nộp chính thức gói hồ sơ');
        await btn.click();
        await new Promise(r => setTimeout(r, 3000));
        break;
      }
    }

    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'stage_03_04_submitted_with_exception.png'), fullPage: true });
    console.log('-> Đã chụp: stage_03_04_submitted_with_exception.png');

    console.log('=== HOÀN TẤT TEST SUBMIT CHẶNG 3 ===');
  } catch (err) {
    console.error('LỖI:', err);
  } finally {
    await browser.close();
  }
}

runStage3Submit();

