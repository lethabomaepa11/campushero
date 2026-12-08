import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const base=new URL(process.env.DESK_TEST_URL||'http://127.0.0.1:3000');
if(!['localhost','127.0.0.1','[::1]'].includes(base.hostname))throw Error('Loopback tests only');
const b=await chromium.launch({headless:true,...(process.env.EDGE_PATH?{executablePath:process.env.EDGE_PATH}:{})});
try{
 const ctx=await b.newContext({viewport:{width:390,height:844}}),page=await ctx.newPage();
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const click=(text)=>page.getByRole('button',{name:text,exact:true}).click();
 const has=async(text)=>page.getByText(text,{exact:true}).first().waitFor();
 await page.goto(base.href);await has('The desk is clear. Add a found item to start.');
 await page.getByLabel('Item description').fill('Synthetic blue bottle');await page.getByLabel('Found near').fill('Practice hall');await click('Add to register');await has('Synthetic blue bottle');await page.reload();await has('Synthetic blue bottle');
 await click('Record claim');assert(await page.getByRole('button',{name:'Issue private receipt'}).isDisabled());await page.getByLabel('I checked ownership in person').check();await click('Issue private receipt');const receipt1=await page.locator('output').innerText();assert.match(receipt1,/^[A-F0-9]{4}(-[A-F0-9]{4}){4}$/);await click('Hide receipt');
 await click('Replace receipt');await page.getByLabel('I checked ownership in person').check();await click('Issue private receipt');const receipt2=await page.locator('output').innerText();assert.notEqual(receipt1,receipt2);await click('Hide receipt');
 await click('Confirm pickup');await page.getByLabel('Collection receipt',{exact:true}).fill(receipt1);await click('Complete handover');await has('Receipt does not match. The item is still held.');await page.getByLabel('Collection receipt',{exact:true}).fill(receipt2.toLowerCase());await click('Complete handover');await has('Collection confirmed.');await page.reload();await page.getByRole('button',{name:'Remove record'}).waitFor();
 await page.getByRole('combobox').selectOption('found');await has('No items in this view.');await page.getByRole('combobox').selectOption('returned');await click('Remove record');await click('Cancel');await has('Synthetic blue bottle');await click('Remove record');await click('Permanently remove');await has('The desk is clear. Add a found item to start.');assert.deepEqual(errors,[]);
 console.log('PASS: mobile intake, reload, ownership check, claim, rotate, reject old receipt, handover, filter, removal and no page errors.');
}finally{await b.close();}
