import test from 'node:test';
import assert from 'node:assert/strict';

import { formatBeijingTime, getTimeModeState } from '../src/timeControls.js';

test('formatBeijingTime renders UTC input as Beijing GMT+8 timestamp', () => {
  const value = formatBeijingTime(new Date('2026-06-12T06:07:08.000Z'));
  assert.equal(value, '2026-06-12 14:07:08 GMT+8');
});

test('formatBeijingTime pads date and time fields', () => {
  const value = formatBeijingTime(new Date('2026-01-02T03:04:05.000Z'));
  assert.equal(value, '2026-01-02 11:04:05 GMT+8');
});

test('getTimeModeState maps UI modes to scene playback state', () => {
  assert.deepEqual(getTimeModeState('realtime'), { paused: false, timeScale: 1, label: '真实时间' });
  assert.deepEqual(getTimeModeState('accelerated'), { paused: false, timeScale: 60, label: '加速模拟 ×60' });
  assert.deepEqual(getTimeModeState('paused'), { paused: true, timeScale: 1, label: '已暂停' });
});

test('paused mode preserves a resumable playback speed', () => {
  const paused = getTimeModeState('paused');
  assert.equal(paused.paused, true);
  assert.ok(paused.timeScale > 0, 'paused mode should not force timeScale to zero because continuing should resume motion');
});

test('getTimeModeState falls back to realtime for unknown modes', () => {
  assert.deepEqual(getTimeModeState('warp'), { paused: false, timeScale: 1, label: '真实时间' });
});
