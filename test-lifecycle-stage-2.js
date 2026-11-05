import puppeteer from 'puppeteer-core';
import fs from 'fs';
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

async function runStage2Test() {
  console.log('=== BẮT ĐẦU TEST CHẶNG 2: CÁ NHÂN TỰ KÊ KHAI & TRA CỨU ĐIỀU KIỆN SƠ BỘ ===');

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
    // 1. TEST GIẢNG VIÊN 1 (01003001 - Đủ 12 tháng A, sáng kiến đạt -> Đạt CSTĐCS)
    // -------------------------------------------------------------
    console.log('[1/3] Kiểm tra Giảng viên 1 (giangvien)...');
    await loginUser(page, 'giangvien', 'password123');

    // 1.1 Tra cứu điều kiện sơ bộ
    await page.goto('http://localhost:5173/evaluation/my-eligibility', { waitUntil: 'networkidle0' });
    await new Promise(r => setTimeout(r, 1500));
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'stage_02_01_eligibility_giangvien1.png'), fullPage: true });
    console.log('-> Đã chụp: stage_02_01_eligibility_giangvien1.png');

    // 1.2 Kê khai Mẫu 01 Viên chức & Nộp hồ sơ
    await page.goto('http://localhost:5173/evaluation/my-dossier', { waitUntil: 'networkidle0' });
    await new Promise(r => setTimeout(r, 1500));

    // Điền ưu điểm, khuyết điểm nếu còn trống
    const textareas = await page.$$('textarea');
    if (textareas.length >= 3) {
      await textareas[0].click({ clickCount: 3 });
      await textareas[0].type('Hoàn thành xuất sắc nhiệm vụ giảng dạy và nghiên cứu khoa học, đạt 12 tháng loại A.');
      await textareas[1].click({ clickCount: 3 });
      await textareas[1].type('Cần tăng cường thêm số lượng công bố quốc tế.');
      await textareas[2].click({ clickCount: 3 });
      await textareas[2].type('Tiếp tục chủ nhiệm đề tài NCKH cấp Bộ và hướng dẫn sinh viên NCKH.');
    }

    // Nhấn nút Nộp hồ sơ tự đánh giá
    const buttons = await page.$$('button');
    for (const btn of buttons) {
      const text = await page.evaluate(el => el.textContent, btn);
      if (text && text.includes('Nộp hồ sơ tự đánh giá')) {
        await btn.click();
        await new Promise(r => setTimeout(r, 2000));
        break;
      }
    }
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'stage_02_02_dossier_giangvien1_submitted.png'), fullPage: true });
    console.log('-> Đã chụp: stage_02_02_dossier_giangvien1_submitted.png');

    // -------------------------------------------------------------
    // 2. TEST GIẢNG VIÊN 2 (01003002 - 12 tháng A nhưng KHÔNG có sáng kiến -> Chỉ đạt LĐTT)
    // -------------------------------------------------------------
    console.log('[2/3] Kiểm tra Giảng viên 2 (01003002)...');
    await loginUser(page, '01003002', 'password123');

    await page.goto('http://localhost:5173/evaluation/my-eligibility', { waitUntil: 'networkidle0' });
    await new Promise(r => setTimeout(r, 1500));
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'stage_02_03_eligibility_giangvien2.png'), fullPage: true });
    console.log('-> Đã chụp: stage_02_03_eligibility_giangvien2.png');

    // Kiểm tra giao diện Mẫu 01 đầy đủ Phần I & Phần II
    await page.goto('http://localhost:5173/evaluation/my-dossier', { waitUntil: 'networkidle0' });
    await new Promise(r => setTimeout(r, 1500));

    // Điền thử thông tin Phần I
    const politicalInput = await page.$('#politicalIdeology');
    if (politicalInput) {
      await politicalInput.type('Chấp hành tốt chủ trương chính sách, tuyệt đối trung thành với Đảng và Nhà nước.');
    }
    const ethicsInput = await page.$('#ethicsLifestyle');
    if (ethicsInput) {
      await ethicsInput.type('Lối sống giản dị, trong sáng, đoàn kết, mẫu mực với sinh viên.');
    }
    const workStyleInput = await page.$('#workStyle');
    if (workStyleInput) {
      await workStyleInput.type('Tác phong sư phạm chuẩn mực, đúng giờ, tận tụy công việc.');
    }
    const disciplineInput = await page.$('#disciplineSense');
    if (disciplineInput) {
      await disciplineInput.type('Chấp hành nghiêm kỷ luật lao động và quy chế đào tạo.');
    }
    const taskInput = await page.$('#taskPerformance');
    if (taskInput) {
      await taskInput.type('Hoàn thành 100% giờ giảng định mức, hướng dẫn 5 đồ án tốt nghiệp.');
    }
    const serviceInput = await page.$('#serviceAttitude');
    if (serviceInput) {
      await serviceInput.type('Thái độ hòa nhã, nhiệt tình hỗ trợ giải đáp thắc mắc cho sinh viên.');
    }

    // Điền Phần II
    const strengthsInput = await page.$('#strengths');
    if (strengthsInput) {
      await strengthsInput.type('Tích cực trong giảng dạy, hoàn thành các nhiệm vụ bộ môn giao.');
    }

    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'stage_02_05_dossier_form_full_mau01.png'), fullPage: true });
    console.log('-> Đã chụp: stage_02_05_dossier_form_full_mau01.png');

    // -------------------------------------------------------------
    // 3. TEST GIẢNG VIÊN 3 (01003003 - Tháng 11 loại C, kỷ luật Cảnh cáo -> Rớt LĐTT & CSTĐCS)
    // -------------------------------------------------------------
    console.log('[3/3] Kiểm tra Giảng viên 3 (01003003)...');
    await loginUser(page, '01003003', 'password123');

    await page.goto('http://localhost:5173/evaluation/my-eligibility', { waitUntil: 'networkidle0' });
    await new Promise(r => setTimeout(r, 1500));
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'stage_02_04_eligibility_giangvien3_failed.png'), fullPage: true });
    console.log('-> Đã chụp: stage_02_04_eligibility_giangvien3_failed.png');

    console.log('=== HOÀN TẤT TEST CHẶNG 2 THÀNH CÔNG ===');
  } catch (err) {
    console.error('LỖI TEST CHẶNG 2:', err);
  } finally {
    await browser.close();
  }
}

runStage2Test();
