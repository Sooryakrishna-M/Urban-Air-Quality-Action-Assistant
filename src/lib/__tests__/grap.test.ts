import assert from 'node:assert/strict';
import test from 'node:test';
import { computeCpcbAqi, mapAqiToGrap } from '../grap.ts';

test('computeCpcbAqi computes Indian CPCB breakpoints accurately', () => {
  assert.equal(computeCpcbAqi(0, 0), 0);
  assert.equal(computeCpcbAqi(30, 50), 50);
  assert.equal(computeCpcbAqi(60, 100), 100);
  assert.equal(computeCpcbAqi(247.7, 250.5), 398);
  // PM10 dominant case: PM2.5 = 20 (33), PM10 = 350 (300)
  assert.equal(computeCpcbAqi(20, 350), 300);
  // Severe+ extrapolation above 380 µg/m³ PM2.5
  assert.ok(computeCpcbAqi(380, 400) >= 500);
});

test('computeCpcbAqi falls back cleanly when PM metrics are invalid', () => {
  assert.equal(computeCpcbAqi(Number.NaN, Number.NaN, 174), 174);
  assert.equal(computeCpcbAqi(-5, -1, 42), 42);
});

test('mapAqiToGrap maps all 6 GRAP stages and severity flags at boundaries', () => {
  const normal = mapAqiToGrap(100);
  assert.equal(normal.stageCode, 'NORMAL');
  assert.equal(normal.isSevere, false);
  assert.equal(normal.isCritical, false);

  const moderate = mapAqiToGrap(101);
  assert.equal(moderate.stageCode, 'MODERATE');
  assert.equal(moderate.isSevere, false);

  const stage1 = mapAqiToGrap(201);
  assert.equal(stage1.stageCode, 'STAGE_I');
  assert.equal(stage1.isSevere, true);
  assert.equal(stage1.isCritical, false);

  const stage2 = mapAqiToGrap(400);
  assert.equal(stage2.stageCode, 'STAGE_II');
  assert.equal(stage2.isSevere, true);
  assert.equal(stage2.isCritical, false);

  const stage3 = mapAqiToGrap(401);
  assert.equal(stage3.stageCode, 'STAGE_III');
  assert.equal(stage3.isSevere, true);
  assert.equal(stage3.isCritical, true);

  const stage4 = mapAqiToGrap(451);
  assert.equal(stage4.stageCode, 'STAGE_IV');
  assert.equal(stage4.isSevere, true);
  assert.equal(stage4.isCritical, true);
});
