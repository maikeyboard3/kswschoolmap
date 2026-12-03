import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAMPUS_LOCATIONS,
  computeCompassNorthDeg,
  computeTimeOfDayState,
  findOverlappingFootprints,
  formatThaiTime,
  ndcToScreen,
} from './campusLocations';
import { findLampsOnRoads } from '../three/campusLayout';

test('all required and updated school buildings and landmarks are present', () => {
  const ids = new Set(CAMPUS_LOCATIONS.map((loc) => loc.id));
  const required = [
    'entrance-gate',
    'school-sign',
    'basketball-court',
    'beach-volleyball-court',
    'futsal-court',
    'salas-futsal',
    'flagpole',
    'buddha-pavilion',
    'spirit-house',
    'building-1',
    'building-2',
    'teacher-garage',
    'canteen',
    'restroom-canteen',
    'multipurpose-1',
    'motorcycle-parking',
    'multipurpose-2',
    'restroom-front',
    'restroom-b2',
    'giant-rain-tree',
    'teacher-houses-west',
    'auditorium-1',
    'football-field',
    'petanque-court',
    'water-tower',
    'auditorium-2',
    'restroom-b4',
    'building-4',
    'school-pond',
    'teacher-house-east',
  ];
  for (const id of required) {
    assert.equal(ids.has(id), true, `Missing required campus location: ${id}`);
  }
});

test('all restrooms are named simply ห้องน้ำ and multipurpose buildings are renamed', () => {
  const restrooms = CAMPUS_LOCATIONS.filter((l) => l.id.startsWith('restroom-'));
  assert.equal(restrooms.length, 4);
  for (const r of restrooms) {
    assert.equal(r.shortName, 'ห้องน้ำ');
    assert.equal(r.name, 'ห้องน้ำ');
  }

  const byId = new Map(CAMPUS_LOCATIONS.map((l) => [l.id, l]));
  assert.equal(byId.get('multipurpose-1')!.shortName, 'อาคารทับทิม');
  assert.equal(byId.get('multipurpose-2')!.shortName, 'อาคารอเนกประสงค์ 2');
});

test('no two campus buildings overlap in 2D footprint', () => {
  const overlaps = findOverlappingFootprints(CAMPUS_LOCATIONS);
  assert.deepEqual(overlaps, [], `Overlapping footprints found: ${JSON.stringify(overlaps)}`);
});

test('updated spatial relationships match the revised school map', () => {
  const byId = new Map(CAMPUS_LOCATIONS.map((l) => [l.id, l]));
  const basketball = byId.get('basketball-court')!;
  const volleyball = byId.get('beach-volleyball-court')!;
  const futsal = byId.get('futsal-court')!;
  const flagpole = byId.get('flagpole')!;
  const mp1 = byId.get('multipurpose-1')!;
  const moto = byId.get('motorcycle-parking')!;
  const football = byId.get('football-field')!;
  const aud1 = byId.get('auditorium-1')!;
  const aud2 = byId.get('auditorium-2')!;
  const rb4 = byId.get('restroom-b4')!;
  const b4 = byId.get('building-4')!;
  const pond = byId.get('school-pond')!;
  const housesWest = byId.get('teacher-houses-west')!;
  const sign = byId.get('school-sign')!;
  const mp2 = byId.get('multipurpose-2')!;
  const rFront = byId.get('restroom-front')!;

  // Basketball on left of gate, beach volleyball immediately west of basketball
  assert.ok(basketball.position[0] < 0);
  assert.ok(volleyball.position[0] < basketball.position[0]);
  // School sign is placed between motorcycle parking and beach volleyball court
  assert.ok(sign.position[0] > moto.position[0]);
  assert.ok(sign.position[0] < volleyball.position[0]);
  // Restroom between multipurpose 1 & 2
  assert.ok(rFront.position[0] > mp2.position[0]);
  assert.ok(rFront.position[0] < mp1.position[0]);
  // Futsal moved north of volleyball/basketball, flagpole attached north of futsal
  assert.ok(futsal.position[2] < volleyball.position[2]);
  assert.ok(flagpole.position[2] < futsal.position[2]);
  // Motorcycle parking is directly south (+Z) behind multipurpose-1
  assert.ok(moto.position[2] > mp1.position[2]);
  // Football field spans between Auditorium 1 and Auditorium 2
  assert.ok(football.footprint[1] >= 40);
  assert.ok(football.position[2] < aud1.position[2]);
  assert.ok(football.position[2] > aud2.position[2]);
  // Restroom west of Building 4, shifted back north behind its front facade
  assert.ok(rb4.position[0] < b4.position[0]);
  assert.ok(rb4.position[2] < b4.position[2]);
  assert.ok(rb4.position[2] > pond.position[2]);
  // Shifted West Teacher Houses closer to Giant Rain Tree, stopping before the Pond
  const rainTree = byId.get('giant-rain-tree')!;
  assert.ok(housesWest.position[2] <= -35);
  assert.ok(housesWest.position[2] > pond.position[2]);
  assert.ok(Math.abs(housesWest.position[0] - rainTree.position[0]) < 10);
  // Large pond is north (-Z) behind Building 4
  assert.ok(pond.position[2] < b4.position[2]);
  // Petanque court aligned with Building 2 (z = -7.0); Water Tower placed at corner before turning to Building 4
  const b2 = byId.get('building-2')!;
  const garage = byId.get('teacher-garage')!;
  const petanque = byId.get('petanque-court')!;
  const waterTower = byId.get('water-tower')!;
  const buddha = byId.get('buddha-pavilion')!;
  const spirit = byId.get('spirit-house')!;
  assert.equal(petanque.position[2], b2.position[2]);
  assert.ok(
    Math.abs(petanque.position[2] - garage.position[2]) <
      Math.abs(waterTower.position[2] - garage.position[2])
  );
  assert.ok(waterTower.position[2] < petanque.position[2]);
  assert.ok(waterTower.position[2] > b4.position[2]);
  assert.ok(
    Math.abs(waterTower.position[2] - b4.position[2]) <
      Math.abs(petanque.position[2] - b4.position[2])
  );
  // Spirit house & Buddha pavilion are beside central road and outside futsal court
  assert.ok(spirit.position[2] < buddha.position[2]);
  assert.ok(buddha.position[0] < 0 && buddha.position[0] > futsal.position[0]);
  // East Teacher House aligned directly with Auditorium 2 (same Z axis)
  const eastHouse = byId.get('teacher-house-east')!;
  assert.ok(Math.abs(eastHouse.position[2] - aud2.position[2]) <= 0.5);
});

test('no street lamp poles are placed on any campus road', () => {
  const hits = findLampsOnRoads();
  assert.deepEqual(hits, [], `Street lamps overlapping roads: ${JSON.stringify(hits)}`);
});

test('day and night lighting transitions work smoothly', () => {
  const noon = computeTimeOfDayState(12);
  assert.equal(noon.nightFactor, 0);
  assert.equal(noon.windowEmissiveIntensity, 0);
  assert.equal(noon.lampGlowIntensity, 0);

  const night = computeTimeOfDayState(21);
  assert.equal(night.nightFactor, 1);
  assert.ok(night.windowEmissiveIntensity > 1.0);
  assert.ok(night.lampGlowIntensity > 1.0);
  assert.ok(night.starOpacity > 0.8);

  assert.equal(formatThaiTime(12), '12:00 น.');
});

test('ndcToScreen maps coordinates and hides points behind camera', () => {
  const center = ndcToScreen(0, 0, 0.5, 1440, 900);
  assert.equal(center.visible, true);
  assert.equal(center.x, 720);
  assert.equal(center.y, 450);

  const behind = ndcToScreen(0, 0, 1.5, 1440, 900);
  assert.equal(behind.visible, false);
});

test('computeCompassNorthDeg aligns North (-Z) to 0deg and cardinal directions accurately', () => {
  assert.equal(Math.round(computeCompassNorthDeg(0, -1)), 0);
  assert.equal(Math.round(computeCompassNorthDeg(1, 0)), -90);
  assert.equal(Math.round(computeCompassNorthDeg(-1, 0)), 90);
  assert.equal(Math.abs(Math.round(computeCompassNorthDeg(0, 1))), 180);
});
