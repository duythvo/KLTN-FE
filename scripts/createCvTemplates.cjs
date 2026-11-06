const fs = require('fs');
const path = require('path');
const PizZip = require('pizzip');

function processTemplate(inputFile, outputFile) {
  const fullInputPath = path.resolve(__dirname, '..', 'public', 'templates', inputFile);
  const fullOutputPath = path.resolve(__dirname, '..', 'public', 'templates', outputFile);
  
  const content = fs.readFileSync(fullInputPath, 'binary');
  const zip = new PizZip(content);
  let xml = zip.files['word/document.xml'].asText();

  // Helper to replace run text while preserving styling
  // Replace dotted lines or placeholders in paragraphs
  xml = xml.replace(/…+\(\s*ghi mã nhân sự\s*\)…+/g, '{personalId}');
  xml = xml.replace(/…+\(\s*ghi khoa[^\)]*\)…+/g, '{departmentName}');
  xml = xml.replace(/\(Từ ngày 01\/12\/2024 đến ngày 31\/07\/2025\)/g, '(Năm học {academicYear})');
  xml = xml.replace(/\(Từ ngày 01\/ 12 \/ 202 4 đến ngày 31\/07\/2025\)/g, '(Năm học {academicYear})');
  xml = xml.replace(/\(Từ ngày 01\/ 12 \/2024 đến ngày 31\/07\/2025\)/g, '(Năm học {academicYear})');

  // Specific text replacements for dots
  // Họ và tên
  xml = xml.replace(/(Họ và tên[^:]*:)\s*(\.{3,}|…+)/g, '$1 {fullName}');
  // Ngày sinh / Giới tính
  xml = xml.replace(/(Ngày tháng năm sinh:)\s*(\.{3,}|…+)/g, '$1 {birthDate} ');
  xml = xml.replace(/(Giới tính\s*\([^\)]*\))\s*(\.{3,}|…+)/g, '$1: {gender}');
  // Nơi ở
  xml = xml.replace(/(Nơi ở hiện tại:)\s*(\.{3,}|…+)/g, '$1 {address}');
  // Chức danh công tác
  xml = xml.replace(/(4\s*\.1\s*-\s*Chức danh[^\.]*hiện tại:)\s*(\.{3,}|…+|─+)/g, '$1 {currentPosition}');
  // Bậc lương
  xml = xml.replace(/(6\s*\)\s*Bậc lương:)\s*(\.{3,}|…+)/g, '$1 {salaryGrade}');
  // Ngày vào đảng
  xml = xml.replace(/(7\s*\)\s*Ngày vào Đảng[^:]*:)\s*(\.{3,}|…+)/g, '$1 {partyJoinDate}');

  // Sections dotted replacements
  // III. Khen thưởng
  xml = xml.replace(/(III\.\s*KHEN THƯỞNG[^\.]*\.)(\.{3,}|…+)/g, '$1\n{awardsInfo}');
  // IV. Kỷ luật
  xml = xml.replace(/(IV\.\s*KỶ LUẬT[^\.]*\.)(\.{3,}|…+)/g, '$1\n{disciplineInfo}');
  // V. Đi nước ngoài
  xml = xml.replace(/(V\.\s*ĐI NƯỚC NGOÀI[^\)]*\))\s*(\.{3,}|…+)/g, '$1\n{foreignRelations}');
  // VI. Tình trạng sức khỏe
  xml = xml.replace(/(VI\.\s*TÌNH TRẠNG SỨC KHỎE[^\.]*\.)(\.{3,}|…+)/g, '$1\n{healthStatus}');
  // VII. Kinh tế bản thân
  xml = xml.replace(/(VII\.\s*VỀ KINH TẾ BẢN THÂN[^\:]*\:)\s*(\.{3,}|…+)/g, '$1\n{assetsAndIncome}');
  // VIII. Gia đình
  xml = xml.replace(/(VIII\.\s*VỀ GIA ĐÌNH[^\)]*\))\s*(\.{3,}|…+)/g, '$1\n{familyCircumstance}');
  // IX. Vấn đề khác
  xml = xml.replace(/(IX\.\s*NHỮNG VẤN ĐỀ KHÁC[^\.]*\.)(\.{3,}|…+)/g, '$1\n{otherMatters}');

  // Date at bottom
  xml = xml.replace(/TP\.\s*Hồ Chí Minh,\s*ngày\s*\.{3,}\s*tháng\s*…+\s*năm\s*20\d{2}/g, 'TP. Hồ Chí Minh, ngày {signDay} tháng {signMonth} năm {signYear}');

  zip.file('word/document.xml', xml);
  const buffer = zip.generate({ type: 'nodebuffer' });
  fs.writeFileSync(fullOutputPath, buffer);
  console.log('Created template:', outputFile, 'size:', buffer.length);
}

// Also process 1 To Trinh
function processToTrinh() {
  const fullInputPath = path.resolve(__dirname, '..', 'public', 'templates', '1 To Trinh.docx');
  const fullOutputPath = path.resolve(__dirname, '..', 'public', 'templates', '1 To Trinh_template.docx');
  
  const content = fs.readFileSync(fullInputPath, 'binary');
  const zip = new PizZip(content);
  let xml = zip.files['word/document.xml'].asText();

  xml = xml.replace(/TÊN ĐƠN VỊ:\s*…+/g, 'TÊN ĐƠN VỊ: {departmentName}');
  xml = xml.replace(/Số:\s*\/TTr-\s*\(1\)/g, 'Số: {proposalNumber}');
  xml = xml.replace(/ngày\s*\.{3,}\s*tháng\s*\.{3,}\s*năm\s*20\s*/g, 'ngày {signDay} tháng {signMonth} năm {signYear}');
  xml = xml.replace(/năm học 20…\s*-\s*20…/g, 'năm học {academicYear}');
  xml = xml.replace(/1\.\s*Danh hiệu cho Tập thể đơn vị:\s*…+/g, '1. Danh hiệu cho Tập thể đơn vị: {unitTitleProposed}');
  xml = xml.replace(/2\.\s*Danh hiệu Lao động tiên tiến cho…\s*\.\.cá nhân/g, '2. Danh hiệu Lao động tiên tiến cho {ldttCount} cá nhân');
  xml = xml.replace(/Chiến sĩ thi đua cơ sở cho\s*…+\s*cá nhân/g, 'Chiến sĩ thi đua cơ sở cho {cstdcsCount} cá nhân');
  xml = xml.replace(/- Tập thể:\s*/g, '- Tập thể: {bkBoTapThe}\n');
  xml = xml.replace(/- Cá nhân:\s*/g, '- Cá nhân: {bkBoCaNhan}\n');
  xml = xml.replace(/Chiến sĩ thi đua Bộ Công Thương cho\s*\.{3,}\s*cá nhân/g, 'Chiến sĩ thi đua Bộ Công Thương cho {cstdBoCount} cá nhân');

  zip.file('word/document.xml', xml);
  const buffer = zip.generate({ type: 'nodebuffer' });
  fs.writeFileSync(fullOutputPath, buffer);
  console.log('Created template: 1 To Trinh_template.docx, size:', buffer.length);
}

processTemplate('09.PhieubosungLylichVienchuc.docx', '09.PhieubosungLylichVienchuc_template.docx');
processTemplate('10.PhieubosungLylichNguoilaodong.docx', '10.PhieubosungLylichNguoilaodong_template.docx');
processToTrinh();
