const fs = require('fs');
const path = require('path');
const PizZip = require('pizzip');
const Docxtemplater = require('docxtemplater');

function buildTemplate(srcName, dstName) {
  const srcPath = path.join(__dirname, '../public/templates', srcName);
  const dstPath = path.join(__dirname, '../public/templates', dstName);

  const content = fs.readFileSync(srcPath);
  const zip = new PizZip(content);
  let xml = zip.file('word/document.xml').asText();

  // 1. Ngày tháng năm ký: 'Thành phố Hồ Chí Minh, ngày     tháng    năm 20'
  xml = xml.replace(/Thành phố\s*Hồ Chí Minh,\s*ngày\s*tháng\s*năm\s*20\s*/g, 'Thành phố Hồ Chí Minh, ngày {signDay} tháng {signMonth} năm {signYear}');

  // 2. Tên tập thể đề nghị
  xml = xml.replace(/Tên tập thể đề nghị\s*\(Ghi đầy đủ bằng chữ in thường, không viết tắt\)/g, '{departmentName}');

  // 3. Địa điểm trụ sở chính
  xml = xml.replace(/- Địa điểm trụ sở chính, điện thoại, fax; địa chỉ trang tin điện tử;/g, '- Địa điểm trụ sở: {address} | Điện thoại: {phone} | Email/Website: {website}');

  // 4. Quá trình thành lập và phát triển
  xml = xml.replace(/- Quá trình thành lập và phát triển;/g, '- Quá trình thành lập và phát triển: {establishmentHistory}');

  // 5. Những đặc điểm chính
  xml = xml.replace(/- Những đặc điểm chính của đơn vị, địa phương \(về điều kiện tự nhiên, xã hội, cơ cấu tổ chức, cơ sở vật chất\), các tổ chức đảng, đoàn thể\./g, '- Đặc điểm chính về tổ chức, nhân sự, cơ sở vật chất: {organizationOverview}');

  // 6. Chức năng nhiệm vụ
  xml = xml.replace(/2\.\s*Chức năng, nhiệm vụ:\s*Chức năng, nhiệm vụ được giao/g, '2. Chức năng, nhiệm vụ: {functionsAndTasks}');

  // 7. Báo cáo thành tích thực hiện nhiệm vụ (II.1)
  xml = xml.replace(/Báo cáo thành tích của năm học mà đơn vị đề xuất danh hiệu Tập thể lao động [^.]*\./g, '1. Kết quả thực hiện nhiệm vụ được giao:\n{tasksResult}');

  // 8. Biện pháp hoặc nguyên nhân (II.2)
  xml = xml.replace(/2\.\s*Những biện pháp hoặc nguyên nhân đạt được thành tích; các phong trào thi đua đã được thực hiện có hiệu quả trong thực tiễn hoạt động, sản xuất, công tác của cơ quan, đơn vị\./g, '2. Những biện pháp hoặc nguyên nhân đạt được thành tích; các phong trào thi đua:\n{measuresAndCauses}');

  // 9. Chủ trương chính sách của Đảng (II.3)
  xml = xml.replace(/3\.\s*Việc thực hiện chủ trương, chính sách của Đảng, pháp luật của Nhà nước\.\s*Việc thực hiện chủ trương, đường lối của Đảng, chính sách và pháp luật của Nhà nước; chăm lo đời sống cán bộ, nhân viên; hoạt động xã hội, từ thiện\.\.\./g, '3. Việc thực hiện chủ trương, đường lối của Đảng, chính sách pháp luật; chăm lo đời sống cán bộ, nhân viên; công tác từ thiện xã hội:\n{partyPolicyCompliance}');

  // 10. Hoạt động đảng đoàn thể (II.4)
  xml = xml.replace(/4\.\s*Hoạt động của tổ chức đảng, đoàn thể\.\s*Công tác xây dựng đảng, đoàn thể: Nêu vai trò, kết quả hoạt động và xếp loại của tổ chức đảng, đoàn thể \(ghi số, ngày tháng năm của giấy chứng nhận hoặc quyết định công nhận\)\./g, '4. Hoạt động và xếp loại của tổ chức đảng, đoàn thể:\n{partyAndUnionActivities}');

  // 11. Bảng 1: Lịch sử thi đua
  const rowThiDua = 
    '<w:tr w:rsidR="005A3719"><w:trPr><w:trHeight w:val="450"/></w:trPr>' +
      '<w:tc><w:tcPr><w:tcW w:w="1200" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="26"/></w:rPr><w:t>{#emulationHistory}{year}</w:t></w:r></w:p></w:tc>' +
      '<w:tc><w:tcPr><w:tcW w:w="3200" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr><w:p><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="26"/></w:rPr><w:t>{title}</w:t></w:r></w:p></w:tc>' +
      '<w:tc><w:tcPr><w:tcW w:w="5600" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr><w:p><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="26"/></w:rPr><w:t>{decisionInfo}{/emulationHistory}</w:t></w:r></w:p></w:tc>' +
    '</w:tr>';

  // Bảng 2: Khen thưởng
  const rowKhenThuong = 
    '<w:tr w:rsidR="005A3719"><w:trPr><w:trHeight w:val="450"/></w:trPr>' +
      '<w:tc><w:tcPr><w:tcW w:w="1200" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="26"/></w:rPr><w:t>{#awardHistory}{year}</w:t></w:r></w:p></w:tc>' +
      '<w:tc><w:tcPr><w:tcW w:w="3200" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr><w:p><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="26"/></w:rPr><w:t>{awardForm}</w:t></w:r></w:p></w:tc>' +
      '<w:tc><w:tcPr><w:tcW w:w="5600" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr><w:p><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="26"/></w:rPr><w:t>{decisionInfo}{/awardHistory}</w:t></w:r></w:p></w:tc>' +
    '</w:tr>';

  // Replace rows in tables
  const tables = xml.match(/<w:tbl[\s\S]*?<\/w:tbl>/g);
  if (tables && tables.length >= 3) {
    let tbl1 = tables[1];
    const tbl1Rows = tbl1.match(/<w:tr[\s\S]*?<\/w:tr>/g);
    if (tbl1Rows && tbl1Rows.length >= 2) {
      const headerRow = tbl1Rows[0];
      const newTbl1 = tbl1.replace(/<w:tr[\s\S]*<\/w:tbl>/, headerRow + rowThiDua + '</w:tbl>');
      xml = xml.replace(tbl1, newTbl1);
    }

    const tables2 = xml.match(/<w:tbl[\s\S]*?<\/w:tbl>/g);
    let tbl2 = tables2[2];
    const tbl2Rows = tbl2.match(/<w:tr[\s\S]*?<\/w:tr>/g);
    if (tbl2Rows && tbl2Rows.length >= 2) {
      const headerRow = tbl2Rows[0];
      const newTbl2 = tbl2.replace(/<w:tr[\s\S]*<\/w:tbl>/, headerRow + rowKhenThuong + '</w:tbl>');
      xml = xml.replace(tbl2, newTbl2);
    }
  }

  // 12. Đoạn kết
  xml = xml.replace(/tập thể\s*[…\.]+\s*Trường Đại học Công nghiệp/g, 'tập thể {departmentName}, Trường Đại học Công nghiệp');

  zip.file('word/document.xml', xml);
  const outBuf = zip.generate({ type: 'nodebuffer', compression: 'DEFLATE' });
  fs.writeFileSync(dstPath, outBuf);
  console.log('Successfully created:', dstName);
}

buildTemplate('4 Bao cao thanh tich_tap the Lao Dong Tien tien.docx', '4 Bao cao thanh tich_tap the Lao Dong Tien tien_template.docx');
buildTemplate('5 Bao cao thanh tich_tap the Lao Dong Xuat sac.docx', '5 Bao cao thanh tich_tap the Lao Dong Xuat sac_template.docx');

