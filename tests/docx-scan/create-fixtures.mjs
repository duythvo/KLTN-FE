import JSZip from 'jszip';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const destination = fileURLToPath(new URL('../../fixtures/docx/', import.meta.url));
const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const run = text => `<w:r><w:t xml:space="preserve">${text}</w:t></w:r>`;
const p = text => `<w:p>${run(text)}</w:p>`;
const cell = text => `<w:tc><w:tcPr><w:tcW w:w="4500" w:type="dxa"/></w:tcPr>${p(text)}</w:tc>`;
const row = (...cells) => `<w:tr>${cells.map(cell).join('')}</w:tr>`;
const table = rows => `<w:tbl><w:tblPr><w:tblW w:w="9000" w:type="dxa"/></w:tblPr><w:tblGrid><w:gridCol w:w="4500"/><w:gridCol w:w="4500"/></w:tblGrid>${rows}</w:tbl>`;
const samples = [
  { name:'split-runs', body:'<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="26"/></w:rPr><w:t>Before {{ho</w:t></w:r><w:r><w:rPr><w:i/></w:rPr><w:t>_ten}} after</w:t></w:r></w:p>', expected:[['ho_ten','text','marker']] },
  { name:'leaders-and-types', body:p('Họ tên: ........')+p('Số điện thoại: _____')+p('CCCD: ........')+p('Kinh phí: ........')+p('Ngày ... tháng ... năm ....'), expected:[['ho_ten','text','leader'],['so_dien_thoai','tel','leader'],['cccd','idNumber','leader'],['kinh_phi','currency','leader'],['ngay_thang_nam','date','date']] },
  { name:'checkbox-radio', body:p('Đồng ý: ☐')+p('Giới tính: ☐ Nam ☐ Nữ'), expected:[['dong_y','checkbox','checkbox'],['gioi_tinh','radio','checkbox']] },
  { name:'two-signatures', body:table(row('Người lập','Xác nhận')+row('','')), expected:[['nguoi_lap','signature','signature'],['xac_nhan','signature','signature']] },
  { name:'label-cell', body:table(row('Email','')), expected:[['email','email','labelCell']] },
  { name:'list-table', body:table(row('Họ tên','Số điện thoại')+row('','')), expected:[['danh_sach','table','table']] },
  { name:'nested-table', body:table(`<w:tr><w:tc><w:tcPr/>${p('Outer')}${table(row('Email',''))}${p('')}</w:tc>${cell('Static')}</w:tr>`), expected:[['email','email','labelCell']] },
  { name:'header-footer-landscape', body:p('Body {{ho_ten}}'), header:p('Header {{ho_ten}}'), footer:p('Footer {{so_luong}}'), landscape:true, expected:[['ho_ten','text','marker'],['so_luong','number','marker']] },
  { name:'controls-alternate', body:'<w:sdt><w:sdtPr><w:tag w:val="Email"/></w:sdtPr><w:sdtContent>'+p('Nhập email')+'</w:sdtContent></w:sdt>'+p('')+'<w:p><mc:AlternateContent><mc:Choice Requires="w"><w:r><w:t>{{choice}}</w:t></w:r></mc:Choice><mc:Fallback><w:r><w:t>{{fallback}}</w:t></w:r></mc:Fallback></mc:AlternateContent></w:p><w:p><w:r><w:fldChar w:fldCharType="begin"><w:ffData><w:name w:val="Ho ten"/></w:ffData></w:fldChar></w:r><w:r><w:instrText> FORMTEXT </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r>'+run('Nhập tên')+'<w:r><w:fldChar w:fldCharType="end"/></w:r></w:p>', expected:[['choice','text','marker'],['email','email','contentControl'],['ho_ten','text','legacyForm']] },
];
await mkdir(destination,{recursive:true});
for(const s of samples){
  const zip=new JSZip();
  const extraTypes=['header','footer'].filter(k=>s[k]).map(k=>`<Override PartName="/word/${k}1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.${k}+xml"/>`).join('');
  zip.file('[Content_Types].xml',`<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>${extraTypes}</Types>`);
  zip.file('_rels/.rels','<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
  let references='';const rels=[];
  for(const kind of ['header','footer'])if(s[kind]){
    zip.file(`word/${kind}1.xml`,`<?xml version="1.0" encoding="UTF-8"?><w:${kind==='header'?'hdr':'ftr'} xmlns:w="${W}">${s[kind]}</w:${kind==='header'?'hdr':'ftr'}>`);
    rels.push(`<Relationship Id="${kind}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${kind}" Target="${kind}1.xml"/>`);
    references+=`<w:${kind}Reference w:type="default" r:id="${kind}"/>`;
  }
  zip.file('word/_rels/document.xml.rels',`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join('')}</Relationships>`);
  zip.file('word/document.xml',`<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="${W}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"><w:body>${s.body}<w:sectPr>${references}<w:pgSz w:w="${s.landscape?16838:11906}" w:h="${s.landscape?11906:16838}"${s.landscape?' w:orient="landscape"':''}/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1418"/></w:sectPr></w:body></w:document>`);
  await writeFile(`${destination}/${s.name}.docx`,await zip.generateAsync({type:'nodebuffer',compression:'DEFLATE'}));
  await writeFile(`${destination}/${s.name}.golden.json`,JSON.stringify(s.expected.map(([name,type,detector])=>({name,type,detector})),null,2)+'\n');
}
