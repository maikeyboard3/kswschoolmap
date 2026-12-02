import test from 'node:test';
import assert from 'node:assert/strict';
import { CAMPUS_LOCATIONS } from '../data/campusLocations';
import {
  DEFAULT_MAP_2D_HEIGHT,
  DEFAULT_MAP_2D_WIDTH,
  getCampus2DMapLabels,
  worldToMap2D,
} from './export2DMap';

test('worldToMap2D maps campus bounds monotonically inside the printable canvas frame', () => {
  const nw = worldToMap2D(-64, -62);
  const se = worldToMap2D(54, 62);
  const center = worldToMap2D(0, 0);

  assert.ok(nw.x >= 80 && nw.x < center.x);
  assert.ok(se.x > center.x && se.x <= DEFAULT_MAP_2D_WIDTH - 80);
  assert.ok(nw.y >= 140 && nw.y < center.y);
  assert.ok(se.y > center.y && se.y <= DEFAULT_MAP_2D_HEIGHT - 140);
});

test('getCampus2DMapLabels covers every location including อาคารทับทิม', () => {
  const labels = getCampus2DMapLabels();
  assert.equal(labels.length, CAMPUS_LOCATIONS.length);
  const tubtim = labels.find((l) => l.id === 'multipurpose-1');
  assert.ok(tubtim);
  assert.equal(tubtim.label, 'อาคารทับทิม');
});
