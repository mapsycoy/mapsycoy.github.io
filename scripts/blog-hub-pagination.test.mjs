import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { parse } from 'parse5';
globalThis.HTMLElement = class {};
const { batchSize, initialVisible, nextVisible } = await import('../src/utils/blogHubPagination.js');
const find=(n,p)=>[...(p(n)?[n]:[]),...(n.childNodes??[]).flatMap(c=>find(c,p))];
const attr=(n,k)=>n.attrs?.find(a=>a.name===k)?.value;
test('responsive initial and subsequent batches, including short lists and legacy links',()=>{
  assert.equal(batchSize(true),12); assert.equal(batchSize(false),6);
  assert.equal(initialVisible(25,true,null),12); assert.equal(initialVisible(25,false,null),6);
  assert.equal(initialVisible(3,true,null),3); assert.equal(initialVisible(6,false,null),6);
  assert.equal(nextVisible(12,true,25),24); assert.equal(nextVisible(6,false,25),12);
  assert.equal(nextVisible(24,true,25),25);
  assert.equal(initialVisible(25,true,'2'),16); assert.equal(initialVisible(25,false,'999'),25);
  for(const page of [null,'abc','-2','1.5','0']) assert.equal(initialVisible(22,false,page),6);
});
for(const route of ['','ko/','en/']) test(`${route||'default'} hub order, independent load-more controls and no-JS links`,async()=>{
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
 for(const list of lists){
   assert.equal(attr(list,'data-page-size'),'8'); // legacy bookmark stride, not the new batch size
   const more=find(list,n=>n.tagName==='button'&&attr(n,'data-hub-more')!==undefined);
   assert.equal(more.length,1);assert.ok(attr(more[0],'hidden')!==undefined);
   assert.ok(find(list,n=>n.tagName==='ul'&&attr(n,'id')===attr(more[0],'aria-controls'))[0]);
   assert.ok(find(list,n=>n.tagName==='a').length>0);
   assert.ok(find(list,n=>attr(n,'data-hub-entry')!==undefined).every(n=>attr(n,'hidden')===undefined));
   assert.equal(find(list,n=>n.tagName==='nav').length,0);
 }
});
