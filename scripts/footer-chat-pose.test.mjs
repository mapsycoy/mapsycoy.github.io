import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aiProjection, footerChatAttending, footerChatPose, stepFooterChatFocus } from '../src/utils/footer-sketch.ts';

const sidePose = { turn: .9, angle: -5, gaze: .7, antenna: 2, blink: .3 };
const front = { turn: 0, angle: -0, gaze: 0, antenna: 0, blink: 1 };
test('focus alone leaves the gardener alone; listening and replies hold attention', () => {
  for (const state of ['closed', 'idle']) assert.equal(footerChatAttending(state), false);
  for (const state of ['listening', 'thinking', 'replying']) assert.equal(footerChatAttending(state), true);
});
test('turns from either side and centers body, antenna and eyes before resting', () => {
  for (const direction of [-1, 1]) {
    const pose = { ...sidePose, turn: sidePose.turn * direction };
    assert.deepEqual(footerChatPose(pose, 0), pose);
    const midpoint = footerChatPose(pose, stepFooterChatFocus(0, true, 145));
    assert.ok(Math.abs(midpoint.turn) > 0 && Math.abs(midpoint.turn) < Math.abs(pose.turn));
    const end = footerChatPose(pose, stepFooterChatFocus(.5, true, 145));
    assert.deepEqual({ ...end, turn: Math.abs(end.turn) }, front);
    assert.equal(aiProjection(end.turn).sx, 1);
    assert.equal(aiProjection(end.turn).shift + 0, 0);
  }
});
test('clearing or blurring reverses a partial turn without changing the frozen pose', () => {
  const attained = stepFooterChatFocus(0, true, 95);
  assert.equal(stepFooterChatFocus(attained, false, 0), attained);
  assert.equal(stepFooterChatFocus(attained, false, 95), 0);
  assert.deepEqual(footerChatPose(sidePose, 0), sidePose);
  assert.equal(stepFooterChatFocus(1, true, 500), 1);
});
