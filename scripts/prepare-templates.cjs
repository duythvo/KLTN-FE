const fs = require('fs');
const path = require('path');
const PizZip = require('pizzip');

function prepareMau03() {
  const origPath = path.resolve(__dirname, '../public/templates/03.Nhanxetcuacapuychibodoivoivienchucquanlyladangvien.docx');
  const targetPath = path.resolve(__dirname, '../public/templates/03.Nhanxetcuacapuychibodoivoivienchucquanlyladangvien_template.docx');
  if (!fs.existsSync(origPath)) return;

  const content = fs.readFileSync(origPath);
  const zip = new PizZip(content);
  let xml = zip.files['word/document.xml'].asText();

  // Replace places where values should go
  xml = xml.replace(/CHI BỘ\s*…+/g, 'CHI BỘ: {partyCellName}');
  xml = xml.replace(/Đồng chí:\s*/g, 'Đồng chí: {fullName} ');
  xml = xml.replace(/Chức vụ:\s*/g, 'Chức vụ: {position} ');
  xml = xml.replace(/Đơn vị công tác:\s*/g, 'Đơn vị công tác: {departmentName} ');

  // Under BÍ THƯ insert signature tag
  const biThuSearch = /BÍ THƯ\<\/w:t\>\<\/w:r\>\<\/w:p\>/;
  const match = xml.match(biThuSearch);
  if (match) {
    const insertXml = '<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:t>{%secretarySignature}</w:t></w:r></w:p><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:b/><w:bCs/><w:sz w:val="28"/><w:szCs w:val="28"/></w:rPr><w:t>{secretaryName}</w:t></w:r></w:p>';
    xml = xml.replace(biThuSearch, match[0] + insertXml);
  }

  zip.file('word/document.xml', xml);
  fs.writeFileSync(targetPath, zip.generate({ type: 'nodebuffer', compression: 'DEFLATE' }));
  console.log('Created Mau 03 template with signature tag!');
}

function prepareCstdcs() {
  const origPath = path.resolve(__dirname, '../public/templates/6 Bao cao thanh tich danh hieu CSTD Co So.docx');
  const targetPath = path.resolve(__dirname, '../public/templates/6 Bao cao thanh tich danh hieu CSTD Co So_template.docx');
  if (!fs.existsSync(origPath)) return;

  const content = fs.readFileSync(origPath);
  const zip = new PizZip(content);
  let xml = zip.files['word/document.xml'].asText();

  // Add signature tag under NGƯỜI BÁO CÁO THÀNH TÍCH
  const searchPattern = /NGƯỜI BÁO CÁO THÀNH TÍCH\<\/w:t\>\<\/w:r\>\<\/w:p\>/;
  const match = xml.match(searchPattern);
  if (match) {
    const insertXml = '<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:t>{%signatureImage}</w:t></w:r></w:p><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:b/><w:bCs/><w:sz w:val="28"/><w:szCs w:val="28"/></w:rPr><w:t>{fullName}</w:t></w:r></w:p>';
    xml = xml.replace(searchPattern, match[0] + insertXml);
  }

  zip.file('word/document.xml', xml);
  fs.writeFileSync(targetPath, zip.generate({ type: 'nodebuffer', compression: 'DEFLATE' }));
  console.log('Created CSTDCS template with signature tag!');
}

prepareMau03();
prepareCstdcs();

