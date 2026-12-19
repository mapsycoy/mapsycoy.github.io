import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {buildPublicKnowledge} from './build-public-knowledge.mjs';

test('published built sources refresh additions, edits and withdrawals without exposing drafts or code',async()=>{
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'public-knowledge-test-'));
  const write=async(p,s)=>{await fs.mkdir(path.dirname(path.join(root,p)),{recursive:true});await fs.writeFile(path.join(root,p),s);};
  try{
    for(const k of ['blog','notes','works'])await fs.mkdir(path.join(root,'src/content',k),{recursive:true});
    const importedCV=JSON.parse(await fs.readFile(new URL('../src/data/cv.json',import.meta.url),'utf8'));
    await write('src/data/cv.json',JSON.stringify({profile:{name:{ko:'이름',en:'Name'}},education:[],experiences:[],projects:[],publicChatName:importedCV.publicChatName}));
    await write('src/data/series.json','{}');await write('src/layouts/Layout.astro','public footer');await fs.mkdir(path.join(root,'dist'));
    await write('dist/cv/index.html','English CV');await write('dist/ko/cv/index.html','Korean CV');
    const article=(status,text,updated='')=>`---\nslug: "21"\ntitle: {ko: 새 글, en: New article}\nstatus: ${status}\npublishedAt: "2026-11-06"\n${updated?'updatedAt: '+JSON.stringify(updated)+'\n':''}---\n${text}\n\n> [!ai-opinion]
> PRIVATE AI OPINION SHOULD NOT BECOME AUTHOR EVIDENCE

<!-- PRIVATE COMMENT -->\n\n\`\`\`js\nPRIVATE CODE\n\`\`\`\n`;
    await write('src/content/blog/21.md',article('published','새롭게 공개한 글의 내용은 다음 세대가 자신만의 경험을 만들어가는 과정에 대한 이야기입니다.'));
    await write('src/content/blog/22.md',article('draft','SECRET DRAFT MATERIAL NEVER PUBLISHED'));
    await write('src/content/blog/_hidden.md',article('published','SECRET HIDDEN MATERIAL NEVER PUBLISHED'));
    for(const p of ['ko/blog/21','blog/21'])await write(`dist/${p}/index.html`,'public page');
    const first=await buildPublicKnowledge(root);
    const nameFacts=first.documents.filter(d=>d.cvIdentity?.startsWith('cv-name-'));
    assert.equal(nameFacts.length,6);
    assert.equal(new Set(nameFacts.map(d=>d.id)).size,6);
    for(const [lang,url] of [['ko','/ko/cv/'],['en','/cv/']]){
      const forLang=nameFacts.filter(d=>d.lang===lang&&d.url===url);
      assert.equal(forLang.length,3);
      assert(forLang.some(d=>d.text.includes('2019')&&!d.text.includes('CEO of the Year')));
      assert(forLang.some(d=>d.text.includes('CEO of the Year')&&!d.text.includes('2019')));
    }
    const firstArticle=first.documents.filter(d=>d.source.endsWith('/21.md'));
    assert(firstArticle.length&&firstArticle.every(d=>d.publishedAt==='2026-11-06'&&!('updatedAt' in d)));
    assert(!JSON.stringify(first).match(/SECRET|PRIVATE|_hidden|22\.md/));
    const {hash,...payload}=first;assert.equal(hash,createHash('sha256').update(JSON.stringify(payload)).digest('hex'));
    const sourcePath=path.join(root,'src/content/blog/21.md');
    await fs.writeFile(sourcePath,(await fs.readFile(sourcePath,'utf8')).replace(/\r?\n/g,'\r\n'));
    assert.equal((await buildPublicKnowledge(root)).hash,first.hash,'Windows and Linux builds must agree');
    await write('src/content/blog/21.md',article('published','수정된 글은 세대 사이에 이야기를 건네고 새로운 추억을 쌓는다는 점을 더욱 분명하게 설명합니다.','2026-12-19'));
    const edited=await buildPublicKnowledge(root);assert.notEqual(edited.hash,first.hash);assert(!edited.documents.some(d=>d.text.includes('새롭게 공개한')));
    assert(edited.documents.filter(d=>d.source.endsWith('/21.md')).every(d=>d.publishedAt==='2026-11-06'&&d.updatedAt==='2026-12-19'));
    await write('src/content/blog/21.md',article('draft','이제 비공개로 전환된 글의 본문은 최신 공개 자료에 남아 있으면 안 됩니다.'));
    const removed=await buildPublicKnowledge(root);assert.equal(removed.documents.length,6);assert(!removed.revisions['src/content/blog/21.md']);
    await write('src/content/blog/21.md',article('published','실제 공개 페이지 없이 자료만 추가되면 빌드가 실패해야 비공개 노출을 막을 수 있습니다.'));
    await fs.unlink(path.join(root,'dist/blog/21/index.html'));await assert.rejects(buildPublicKnowledge(root),/ENOENT/);
  }finally{await fs.rm(root,{recursive:true,force:true});}
});
