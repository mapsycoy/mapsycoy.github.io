// Run after `npm run build`: node --test scripts/series-order.test.mjs
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { test } from 'node:test';
import { parse } from 'parse5';
import yaml from 'js-yaml';

const root = new URL('../', import.meta.url);
const expected = [
  'blog:1', 'blog:2', 'blog:3', 'blog:4', 'blog:5', 'blog:7',
  'blog:8', 'blog:9', 'blog:10', 'blog:16', 'blog:23',
];
const entries = [];
for (const [kind, directory] of [['blog', 'blog']]) {
  for (const filename of await readdir(new URL(`src/content/${directory}/`, root))) {
    if (!filename.endsWith('.md') || filename.startsWith('_')) continue;
    const source = await readFile(new URL(`src/content/${directory}/${filename}`, root), 'utf8');
    const data = yaml.load(source.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? '');
    if (!data || data.status === 'draft') continue;
    entries.push({ kind, id: `${kind}:${filename.slice(0, -3)}`, data });
  }
}
const child = entries.filter(e => e.data.series === 'child-ai' && e.data.seriesOrder !== undefined)
  .sort((a, b) => a.data.seriesOrder - b.data.seriesOrder);
const attribute = (node, name) => node.attrs?.find(a => a.name === name)?.value;
const hasClass = (node, name) => attribute(node, 'class')?.split(/\s+/).includes(name);
const find = (node, predicate) => [ ...(predicate(node) ? [node] : []),
  ...(node.childNodes ?? []).flatMap(child => find(child, predicate)) ];
const text = node => node.nodeName === '#text' ? node.value : (node.childNodes ?? []).map(text).join('');
const documentAt = async route => parse(await readFile(new URL(`dist${route}index.html`, root), 'utf8'));
const routeFor = (id, prefix) => `${prefix}/blog/${id.replace('note:', 'notes/').replace('blog:', '')}/`;
const pad = value => String(value).padStart(2, '0');

test('child-ai has the intended essay entries in editorial order', () => {
  assert.deepEqual(child.map(e => e.id), expected);
  assert.equal(new Set(child.map(e => e.data.seriesOrder)).size, expected.length);
});

for (const [lang, prefix] of [['en', ''], ['ko', '/ko']]) {
  test(`${lang}: card order, detail counters, previous/next links and search metadata agree`, async () => {
    const hub = await documentAt(`${prefix}/blog/`);
    const panel = find(hub, n => attribute(n, 'id') === 'series-panel-child-ai')[0];
    const list = find(panel, n => hasClass(n, 'series-drawer-list'))[0];
    assert.deepEqual(find(list, n => n.tagName === 'a').map(n => attribute(n, 'href')), expected.map(id => routeFor(id, prefix)));
    assert.deepEqual(find(list, n => hasClass(n, 'series-drawer-entry-number')).map(text), expected.map((_, i) => pad(i + 1)));
    assert.deepEqual(find(list, n => hasClass(n, 'series-drawer-entry-title')).map(text), child.map(e => e.kind === 'blog' ? e.data.title[lang] : lang === 'en' ? e.data.titleEn : e.data.title));
    for (const [index, id] of expected.entries()) {
      const page = await documentAt(routeFor(id, prefix));
      const context = find(page, n => hasClass(n, 'blog-series-context'))[0];
      assert.ok(text(context).trim().endsWith(`${index + 1}/${expected.length}`), id);
      const nav = find(page, n => hasClass(n, 'blog-series-navigation'))[0];
      const adjacent = [expected[index - 1], expected[index + 1]].filter(Boolean).map(id => routeFor(id, prefix));
      assert.deepEqual(find(nav, n => n.tagName === 'a').map(n => attribute(n, 'href')), adjacent, id);
      assert.equal(find(page, n => attribute(n, 'data-pagefind-meta') === `series:Series 01 · ${index + 1}/${expected.length}`).length, 1, id);
    }
    const minis = find(hub, n => hasClass(n, 'series-mini-postit'));
    const miniRoute = `${prefix}/blog/mini/child-ai-interaction-research-ideas/`;
    assert.equal(minis.length, 1);
    assert.equal(attribute(minis[0], 'href'), miniRoute);
    const stack = find(hub, n => hasClass(n, 'series-card-stack') && find(n, card => attribute(card, 'id') === 'series-child-ai').length)[0];
    assert.equal(find(stack, n => hasClass(n, 'series-mini-postit')).length, 1);
    assert.equal(find(panel, n => attribute(n, 'href') === miniRoute).length, 0);
    assert.equal(find(hub, n => hasClass(n, 'blog-notes-entry')).length, 0);
    const mini = await documentAt(miniRoute);
    assert.equal(find(mini, n => hasClass(n, 'note-body') && attribute(n, 'lang') === 'ko').length, 1);
    const oldIdeas = await documentAt(`${prefix}/blog/notes/child-ai-interaction-research-ideas/`);
    assert.ok(find(oldIdeas, n => attribute(n, 'http-equiv') === 'refresh' && attribute(n, 'content')?.includes(miniRoute)).length);
    const oldP4C = await documentAt(`${prefix}/blog/notes/p4c-and-art-gifted-education/`);
    assert.equal(find(oldP4C, n => hasClass(n, 'note-post')).length, 0);
    assert.equal(find(hub, n => attribute(n, 'id') === 'series-panel-communicating-intent').length, 0);
    for (const slug of ['17', '20', '24']) await assert.rejects(documentAt(`${prefix}/blog/${slug}/`), { code: 'ENOENT' });
  });

  test(`${lang}: all tag pages use the same essay series positions`, async () => {
    const seen = new Set();
    const tagRoot = new URL(`dist${prefix}/blog/tag/`, root);
    const htmlFiles = (await readdir(tagRoot, { recursive: true })).filter(file => file.endsWith('index.html'));
    for (const file of htmlFiles) {
      const page = parse(await readFile(new URL(file.replaceAll('\\', '/'), tagRoot), 'utf8'));
      for (const link of find(page, n => hasClass(n, 'blog-entry-link'))) {
        const href = attribute(link, 'href');
        const index = expected.findIndex(id => routeFor(id, prefix) === href);
        if (index < 0) continue;
        seen.add(expected[index]);
        const meta = find(link, n => hasClass(n, 'blog-entry-series-meta'))[0];
        assert.equal(text(meta).trim(), `Series 01 · ${pad(index + 1)}/${expected.length}`, href);
      }
    }
    assert.deepEqual([...seen].sort(), expected.filter(id => id.startsWith('blog:')).sort());
  });
}
