import {test} from 'node:test';
import assert from 'node:assert/strict';
import {boundedChatHistory} from '../src/utils/chat-history.mjs';

const exchange = (id, question = 'question', answer = 'answer') => [
  {role: 'user', content: question},
  {role: 'assistant', content: answer, reference: id}
];
test('carries three exchanges and preserves exact answer/text references', () => {
  const all = [1, 2, 3, 4].flatMap(id => exchange(id));
  const history = boundedChatHistory(all);
  assert.deepEqual(history.map(t => t.role), ['user','assistant','user','assistant','user','assistant']);
  assert.deepEqual(history.filter(t => t.reference).map(t => t.reference), [2,3,4]);
  assert.equal(history.at(-1), all.at(-1));
  assert.equal(all.length, 8);
});
test('drops a whole oldest exchange without rewriting signed answer strings', () => {
  const all = [1, 2, 3].flatMap(id => exchange(id, '길'.repeat(600), '답'.repeat(900)));
  const history = boundedChatHistory(all);
  assert.deepEqual(history, all.slice(-4));
  assert.equal(history.reduce((n, t) => n + t.content.length, 0), 3000);
});
test('empty history stays empty', () => assert.deepEqual(boundedChatHistory([]), []));
