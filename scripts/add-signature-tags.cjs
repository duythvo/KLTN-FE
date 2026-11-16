const fs = require('fs');
const path = require('path');
const PizZip = require('pizzip');

function addSignatureTag(filePath) {
  const fullPath = path.resolve(__dirname, '..', filePath);
  if (!fs.existsSync(fullPath)) {
    console.log('File does not exist:', fullPath);
    return;
  }
  const content = fs.readFileSync(fullPath);
  const zip = new PizZip(content);
  let xml = zip.files['word/document.xml'].asText();
  
  if (xml.includes('{%signatureImage}')) {
    console.log(filePath, 'already has {%signatureImage}');
    return;
  }
  
  // Find 'ghi rõ họ tên)' or 'ghi rõ họ và tên)'
  const searchPattern = /ghi rõ họ(?: và)? tên\)\<\/w:t\>\<\/w:r\>\<\/w:p\>/;
  const match = xml.match(searchPattern);
  if (match) {
    const insertXml = '<w:p><w:pPr><w:jc w:val="right"/></w:pPr><w:r><w:t>{%signatureImage}</w:t></w:r></w:p><w:p><w:pPr><w:jc w:val="right"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:b/><w:bCs/><w:sz w:val="28"/><w:szCs w:val="28"/></w:rPr><w:t>{fullName}</w:t></w:r></w:p>';
    xml = xml.replace(searchPattern, match[0] + insertXml);
    zip.file('word/document.xml', xml);
    const updated = zip.generate({ type: 'nodebuffer', compression: 'DEFLATE' });
    fs.writeFileSync(fullPath, updated);
    console.log(filePath, 'successfully updated with {%signatureImage} and {fullName}!');
  } else {
    console.log(filePath, 'pattern not matched');
  }
}

addSignatureTag('public/templates/01.MauVienChuc_template.docx');
addSignatureTag('public/templates/02.MauNguoiLaodong_template.docx');

