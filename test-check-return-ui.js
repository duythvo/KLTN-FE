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

async function testPartyReview() {
  const browser = await puppeteer.launch({
    headless: 'new',
    executablePath: CHROME_PATH,
    userDataDir: PROFILE_DIR,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1440,900']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });

  try {
    await loginUser(page, '01002001', 'password123');

    await page.goto('http://localhost:5173/party/evaluation-reviews', { waitUntil: 'networkidle0' });
    await new Promise(r => setTimeout(r, 2000));

    // Bấm chọn cán bộ đầu tiên nếu có để xem nút Trả về
    const rows = await page.$$('tr');
    if (rows.length > 1) {
      await rows[1].click();
      await new Promise(r => setTimeout(r, 1000));
    }

    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'stage_03_05_party_review_return_ui.png'), fullPage: true });
    console.log('-> Đã chụp: stage_03_05_party_review_return_ui.png');
  } catch (err) {
    console.error(err);
  } finally {
    await browser.close();
  }
}

testPartyReview();
