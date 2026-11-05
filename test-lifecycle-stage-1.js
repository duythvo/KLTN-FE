import puppeteer from 'puppeteer-core';
import fs from 'fs';
import path from 'path';
import xlsx from 'xlsx';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ARTIFACT_DIR = 'C:\\Users\\ADMIN\\.gemini\\antigravity\\brain\\07a035f5-45e7-4a23-a7c0-d158e452be41';
const PROFILE_DIR = 'D:\\KLTN\\.tmp_chrome_profile';
const TEST_DATA_DIR = 'D:\\KLTN\\test-data';

if (!fs.existsSync(TEST_DATA_DIR)) {
  fs.mkdirSync(TEST_DATA_DIR, { recursive: true });
}

// 1. Tạo file Excel hợp lệ (Chuẩn 12 tháng năm học)
function createValidExcel() {
  const filePath = path.join(TEST_DATA_DIR, 'danh_gia_thang_chuan.xlsx');
  const wsData = [
    [
      'Mã nhân sự', 'Họ và tên', 'Đơn vị',
      'Tháng 8', 'Tháng 9', 'Tháng 10', 'Tháng 11', 'Tháng 12',
      'Tháng 1', 'Tháng 2', 'Tháng 3', 'Tháng 4', 'Tháng 5', 'Tháng 6', 'Tháng 7'
    ],
    ['01003001', 'TS. Nguyễn Văn Giảng', 'Khoa CNTT', 'A', 'A', 'A', 'A', 'A', 'A', 'A', 'A', 'A', 'A', 'A', 'A'],
    ['01003002', 'ThS. Trần Thị Giảng 2', 'Khoa CNTT', 'A', 'A', 'A', 'A', 'A', 'A', 'A', 'A', 'A', 'A', 'A', 'A'],
    ['01003003', 'ThS. Hoàng Văn Rớt', 'Khoa CNTT', 'A', 'A', 'A', 'C', 'A', 'A', 'A', 'A', 'A', 'A', 'A', 'B']
  ];
  const ws = xlsx.utils.aoa_to_sheet(wsData);
  const wb = xlsx.utils.book_new();
  xlsx.utils.book_append_sheet(wb, ws, 'XepLoaiThang');
  xlsx.writeFile(wb, filePath);
  return filePath;
}

// 2. Tạo file Excel có lỗi (Mã cán bộ không tồn tại & xếp loại sai)
function createInvalidExcel() {
  const filePath = path.join(TEST_DATA_DIR, 'danh_gia_thang_loi.xlsx');
  const wsData = [
    [
      'Mã nhân sự', 'Họ và tên', 'Đơn vị',
      'Tháng 8', 'Tháng 9', 'Tháng 10', 'Tháng 11', 'Tháng 12',
      'Tháng 1', 'Tháng 2', 'Tháng 3', 'Tháng 4', 'Tháng 5', 'Tháng 6', 'Tháng 7'
    ],
    ['01003001', 'TS. Nguyễn Văn Giảng', 'Khoa CNTT', 'A', 'A', 'A', 'A', 'A', 'A', 'A', 'A', 'A', 'A', 'A', 'A'],
    ['UNKNOWN_999', 'Cán bộ Ma Không Tồn Tại', 'Khoa Lạ', 'A', 'A', 'A', 'A', 'A', 'A', 'A', 'A', 'A', 'A', 'A', 'A'],
    ['01003002', 'ThS. Trần Thị Giảng 2', 'Khoa CNTT', 'A', 'A', 'X_INVALID', 'A', 'A', 'A', 'A', 'A', 'A', 'A', 'A', 'A']
  ];
  const ws = xlsx.utils.aoa_to_sheet(wsData);
  const wb = xlsx.utils.book_new();
  xlsx.utils.book_append_sheet(wb, ws, 'XepLoaiThang');
  xlsx.writeFile(wb, filePath);
  return filePath;
}

async function runStage1Test() {
  console.log('=== BẮT ĐẦU TEST CHẶNG 1: KHỞI TẠO ĐỢT & DỮ LIỆU ĐẦU VÀO ===');
  const validExcelPath = createValidExcel();
  const invalidExcelPath = createInvalidExcel();
  console.log('Đã tạo 2 file test Excel:', validExcelPath, invalidExcelPath);

  const browser = await puppeteer.launch({
    headless: 'new',
    executablePath: CHROME_PATH,
    userDataDir: PROFILE_DIR,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1440,900']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });

  try {
    // 1. Đăng nhập Admin
    console.log('[1/4] Đăng nhập Admin...');
    await page.goto('http://localhost:5173/login', { waitUntil: 'networkidle0' });
    await page.waitForSelector('#personalId', { timeout: 10000 });
    await page.click('#personalId', { clickCount: 3 });
    await page.type('#personalId', 'admin');
    await page.click('#password', { clickCount: 3 });
    await page.type('#password', 'admin');
    await page.click('button[type="submit"]');
    await new Promise(r => setTimeout(r, 2000));

    // 2. Kiểm tra Màn hình Quản lý Đợt đánh giá (/admin/periods)
    console.log('[2/4] Kiểm tra Quản lý đợt đánh giá (/admin/periods)...');
    await page.goto('http://localhost:5173/admin/periods', { waitUntil: 'networkidle0' });
    await new Promise(r => setTimeout(r, 1500));
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'stage_01_01_periods_management.png'), fullPage: true });
    console.log('-> Đã chụp ảnh: stage_01_01_periods_management.png');

    // 3. Kiểm tra Màn hình Nạp Xếp loại Hàng tháng (/admin/monthly-ratings)
    console.log('[3/4] Kiểm tra Import Excel hợp lệ (/admin/monthly-ratings)...');
    await page.goto('http://localhost:5173/admin/monthly-ratings', { waitUntil: 'networkidle0' });
    await new Promise(r => setTimeout(r, 1500));

    // Tìm input file và upload file hợp lệ
    const fileInput = await page.$('input[type="file"]');
    if (fileInput) {
      await fileInput.uploadFile(validExcelPath);
      await new Promise(r => setTimeout(r, 1000));
      
      // Nhấn nút Import
      const buttons = await page.$$('button');
      for (const btn of buttons) {
        const text = await page.evaluate(el => el.textContent, btn);
        if (text && text.includes('Tiến hành Import')) {
          await btn.click();
          break;
        }
      }
      await new Promise(r => setTimeout(r, 3000));
    }
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'stage_01_02_monthly_ratings_valid_import.png'), fullPage: true });
    console.log('-> Đã chụp ảnh: stage_01_02_monthly_ratings_valid_import.png');

    // 4. Kiểm tra trường hợp Negative: Import file có lỗi
    console.log('[4/4] Kiểm tra Import file có lỗi (Unknown user & Invalid grade)...');
    const fileInput2 = await page.$('input[type="file"]');
    if (fileInput2) {
      await fileInput2.uploadFile(invalidExcelPath);
      await new Promise(r => setTimeout(r, 1000));
      
      const buttons = await page.$$('button');
      for (const btn of buttons) {
        const text = await page.evaluate(el => el.textContent, btn);
        if (text && text.includes('Tiến hành Import')) {
          await btn.click();
          break;
        }
      }
      await new Promise(r => setTimeout(r, 3000));
    }
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'stage_01_03_monthly_ratings_invalid_import.png'), fullPage: true });
    console.log('-> Đã chụp ảnh: stage_01_03_monthly_ratings_invalid_import.png');

    console.log('=== HOÀN TẤT TEST CHẶNG 1 THÀNH CÔNG ===');
  } catch (err) {
    console.error('LỖI TEST CHẶNG 1:', err);
  } finally {
    await browser.close();
  }
}

runStage1Test();

