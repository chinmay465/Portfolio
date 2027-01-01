import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { MediaInfo } from '../modules/nivant-audio/src/types';
import { isOpenable, saveBlocker, spaceNeeded } from '../src/core/rules';
import { DEFAULT_SETTINGS } from '../src/core/settings';

const info: MediaInfo = {
  name: 'a.mp4',
  sizeBytes: 1000,
  durationMs: 1000,
  videoMime: 'video/avc',
  audioMime: 'audio/mp4a-latm',
  audioPlayable: true,
  freeBytes: spaceNeeded(1000),
};

test('can save when there is sound and room', () => {
  assert.equal(saveBlocker(info, DEFAULT_SETTINGS), null);
  assert.equal(saveBlocker({ ...info, sizeBytes: null, freeBytes: 0 }, DEFAULT_SETTINGS), null);
});

test('says why it cannot', () => {
  assert.equal(saveBlocker({ ...info, audioMime: null, audioPlayable: false }, DEFAULT_SETTINGS), 'no-audio');
  assert.equal(saveBlocker({ ...info, audioPlayable: false }, DEFAULT_SETTINGS), 'unplayable');
  assert.equal(saveBlocker(info, { ...DEFAULT_SETTINGS, enabled: false }), 'original');
  assert.equal(saveBlocker({ ...info, freeBytes: spaceNeeded(1000) - 1 }, DEFAULT_SETTINGS), 'no-space');
});

test('saving needs the size plus 200 MB', () => {
  assert.equal(spaceNeeded(1_000_000), 1_000_000 + 200 * 1024 * 1024);
});

test('opens only files', () => {
  assert.equal(isOpenable('content://media/external/video/1'), true);
  for (const url of [null, '', 'https://example.com/a.mp4', 'nivant://x', 'file:///a.mp4', 'blob:x']) {
    assert.equal(isOpenable(url), false);
  }
  assert.equal(isOpenable('blob:http://localhost/1', true), true);
  assert.equal(isOpenable('http://localhost:4320/', true), false);
});
