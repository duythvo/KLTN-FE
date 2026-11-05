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

async function runPart2() {
  const browser = await puppeteer.launch({
    headless: 'new',
    executablePath: CHROME_PATH,
    userDataDir: PROFILE_DIR,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1440,1200']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 1200 });

  try {
    console.log('[1/2] Đăng nhập tài khoản Quản trị đơn vị (01002001)...');
    await loginUser(page, '01002001', 'password123');

    console.log('[2/2] Chụp bảng danh sách đề cử và kiểm tra soft-block giải trình...');
    await page.goto('http://localhost:5173/unit/emulation-proposal', { waitUntil: 'networkidle0' });
    await new Promise(r => setTimeout(r, 2000));

    // Scroll to Nominations Table and capture full page
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'stage_03_03_emulation_proposal_full.png'), fullPage: true });
    console.log('-> Đã chụp: stage_03_03_emulation_proposal_full.png');

    console.log('=== TEST PART 2 HOÀN TẤT ===');
  } catch (err) {
    console.error(err);
  } finally {
    await browser.close();
  }
}

runPart2();

