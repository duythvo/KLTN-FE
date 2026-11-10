import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createServer} from 'vite';
const server=await createServer({server:{host:'127.0.0.1',port:0},logLevel:'error'});let browser;
try{
 await server.listen();browser=await chromium.launch({headless:true,channel:process.env.BROWSER_CHANNEL||undefined});const page=await browser.newPage({viewport:{width:1200,height:900}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/tests/fixtures/marker-form.html`);
 await page.getByRole('button',{name:'Tạo & tải Word',exact:true}).click();await page.getByRole('alert').waitFor();
 assert.equal(await page.evaluate(()=>localStorage.getItem('marker-form-submitted')),null);
 await page.getByLabel('Họ tên *',{exact:true}).fill('Nguyễn Văn A');await page.getByLabel('Ngày sinh *',{exact:true}).fill('1999-12-31');
 await page.getByLabel('Số lượng *',{exact:true}).fill('12');await page.getByLabel('Kinh phí',{exact:true}).fill('1234.56');
 await page.getByLabel('CCCD *',{exact:true}).fill('001234567890');await page.getByLabel('Đơn vị *',{exact:true}).selectOption('Khoa B');
 await page.getByRole('radio',{name:'Có',exact:true}).check();await page.getByLabel('Đồng ý *',{exact:true}).check();
 await page.getByLabel('Chữ ký *',{exact:true}).setInputFiles({name:'sign.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==','base64')});
 await page.getByRole('img',{name:'Ảnh đã chọn'}).waitFor();await page.getByRole('button',{name:'Thêm dòng Thành viên'}).click();
 await page.getByLabel('Tên dòng 1').fill('Trần B');await page.getByLabel('Email dòng 1').fill('b@example.com');
 await page.getByRole('button',{name:'Tạo & tải Word',exact:true}).click();
 await page.waitForFunction(()=>localStorage.getItem('marker-form-submitted'));
 const values=await page.evaluate(()=>JSON.parse(localStorage.getItem('marker-form-submitted')));
 assert.equal(values.id,'001234567890');assert.equal(values.count,12);assert.equal(values.date,'1999-12-31');assert.equal(values.agree,true);assert.equal(values.radio,'Có');assert.equal(values.rows[0].email,'b@example.com');assert.ok(values.signature.startsWith('data:image/png;base64,'));
 assert.deepEqual(errors,[]);console.log('PASS form: invalid submit blocked; typed values, required checkbox, radio, image and table submitted.');
}finally{await browser?.close();await server.close();}
