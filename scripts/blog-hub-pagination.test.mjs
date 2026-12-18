import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { parse } from 'parse5';
globalThis.HTMLElement = class {};
const { clampPage, pageItems } = await import('../src/utils/blogHubPagination.js');
const find=(n,p)=>[...(p(n)?[n]:[]),...(n.childNodes??[]).flatMap(c=>find(c,p))];
const attr=(n,k)=>n.attrs?.find(a=>a.name===k)?.value;
test('page bounds and bounded navigation',()=>{
  for(const value of [null,'','abc','-2','1.5']) assert.equal(clampPage(value,4),1);
  assert.equal(clampPage('99',4),4); assert.equal(clampPage('0',4),1);
  assert.deepEqual(pageItems(50,100),[1,'…',49,50,51,'…',100]);
});
for(const route of ['','ko/','en/']) test(`${route||'default'} hub order, independent 8-post limits and no-JS links`,async()=>{
 const doc=parse(await readFile(new URL(`../dist/${route}blog/index.html`,import.meta.url),'utf8'));
 const cards=find(doc,n=>attr(n,'class')==='series-card');
 assert.equal(find(doc,n=>['data-series-controls','data-series-previous','data-series-next'].some(a=>attr(n,a)!==undefined)).length,0);
 assert.equal(find(doc,n=>attr(n,'data-series-track')!==undefined).length,1);
 const expected=[['series-ip-inheritance',2],['series-child-ai',1]];
 assert.deepEqual(cards.map(card=>attr(card,'id')),expected.map(([id])=>id));
 for(const [id,number] of expected){
   const card=cards.find(node=>attr(node,'id')===id);
   const panelId=attr(card,'data-series-open');
   const panel=find(doc,n=>n.tagName==='dialog'&&attr(n,'id')===panelId)[0];
   assert.ok(panel);
   assert.equal(attr(card,'aria-controls'),panelId);
   assert.ok(attr(card,'aria-label')?.trim());
   assert.equal(find(card,n=>n.tagName==='svg').length,1);
   assert.equal(find(card,n=>n.nodeName==='#text'&&n.value.trim()).length,0);
   const kicker=find(panel,n=>attr(n,'class')==='series-card-kicker')[0];
   assert.equal(Number(kicker.childNodes[0].value.match(/\d+/)[0]),number);
 }
 const lists=find(doc,n=>n.tagName==='blog-hub-list');
 assert.equal(lists.length,2);
 const layout=find(doc,n=>attr(n,'class')==='blog-hub-lists')[0];
 assert.deepEqual(find(layout,n=>n.tagName==='blog-hub-list'),lists);
 assert.deepEqual(lists.map(n=>attr(n,'data-page-param')),['writingPage','newsPage']);
 for(const list of lists){assert.equal(attr(list,'data-page-size'),'8');assert.ok(find(list,n=>n.tagName==='a').length>0);assert.ok(find(list,n=>attr(n,'data-hub-entry')!==undefined).every(n=>attr(n,'hidden')===undefined));}
});
