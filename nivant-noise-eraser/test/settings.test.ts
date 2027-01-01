import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clampSettings, DEFAULT_PREFS, DEFAULT_SETTINGS, parsePrefs, PRESETS, presetOf } from '../src/core/settings';

test('clamps and rounds', () => {
  assert.deepEqual(clampSettings({ enabled: false, strength: 140, voiceBoostDb: -3 }), {
    enabled: false,
    strength: 100,
    voiceBoostDb: 0,
    playModel: 'better',
    saveModel: 'auto',
  });
  const chosen = clampSettings({ playModel: 'fast', saveModel: 'better' });
  assert.deepEqual([chosen.playModel, chosen.saveModel], ['fast', 'better']);
  assert.equal(clampSettings({ playModel: 'auto' }).playModel, 'better');
  assert.equal(clampSettings({ strength: 33.6 }).strength, 34);
});

test('falls back to the default for junk', () => {
  for (const junk of [null, 5, 'x', {}, { strength: 'a', voiceBoostDb: NaN }]) {
    assert.deepEqual(clampSettings(junk), DEFAULT_SETTINGS);
  }
});

test('parses stored preferences', () => {
  assert.deepEqual(parsePrefs(null), DEFAULT_PREFS);
  assert.deepEqual(parsePrefs('{bad'), DEFAULT_PREFS);
  assert.deepEqual(parsePrefs('null'), DEFAULT_PREFS);
  assert.equal(parsePrefs('{"lang":"mr"}').lang, 'mr');
  assert.equal(parsePrefs('{"settings":{"strength":10}}').settings.strength, 10);
});

test('names the preset that matches', () => {
  for (const p of PRESETS) assert.equal(presetOf(p), p.id);
  assert.equal(presetOf(DEFAULT_SETTINGS), 'balanced');
  assert.equal(presetOf({ strength: 81, voiceBoostDb: 0 }), null);
});
