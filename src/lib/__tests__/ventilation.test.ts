import assert from 'node:assert/strict';
import test from 'node:test';
import { findSafeVentilationWindow } from '../ventilation.ts';

test('findSafeVentilationWindow selects the lowest 2h window strictly between 10 AM and 5 PM', () => {
  const times = [
    '2026-11-30T03:00',
    '2026-11-30T04:00',
    '2026-11-30T10:00',
    '2026-11-30T11:00',
    '2026-11-30T12:00',
    '2026-11-30T13:00',
    '2026-11-30T14:00',
    '2026-11-30T15:00',
    '2026-11-30T16:00',
    '2026-11-30T20:00',
  ];
  // 03:00-04:00 is lowest overall (10), but must be ignored because it's outside 10 AM–5 PM
  const pm25 = [10, 10, 140, 130, 80, 42, 48, 95, 110, 190];

  const win = findSafeVentilationWindow(times, pm25);
  assert.equal(win.startTime, '1:00 PM');
  assert.equal(win.endTime, '3:00 PM');
  assert.equal(win.avgPm25, 45);
  assert.equal(win.status, 'Safe');
});

test('findSafeVentilationWindow classifies Caution and Keep Sealed correctly', () => {
  const times = [
    '2026-11-30T10:00',
    '2026-11-30T11:00',
    '2026-11-30T12:00',
    '2026-11-30T13:00',
  ];

  const caution = findSafeVentilationWindow(times, [130, 100, 90, 140]);
  assert.equal(caution.startTime, '11:00 AM');
  assert.equal(caution.endTime, '1:00 PM');
  assert.equal(caution.avgPm25, 95);
  assert.equal(caution.status, 'Caution');

  const sealed = findSafeVentilationWindow(times, [210, 180, 160, 190]);
  assert.equal(sealed.status, 'Keep Sealed');
  assert.equal(sealed.avgPm25, 170);
});

test('findSafeVentilationWindow handles missing or sparse daytime slots gracefully', () => {
  const win = findSafeVentilationWindow(['2026-11-30T08:00', '2026-11-30T21:00'], [70, 90]);
  assert.equal(win.avgPm25, 80);
  assert.equal(win.status, 'Caution');
});
