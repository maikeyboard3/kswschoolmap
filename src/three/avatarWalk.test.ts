import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AVATAR_SPRINT_SPEED,
  AVATAR_SPAWN,
  AVATAR_WALK_SPEED,
  CAMPUS_SEATS,
  buildCampusObstacles,
  computeAvatarCameraPose,
  findNearestCampusLocation,
  findNearestSeat,
  getFloorElevationAt,
  getInteriorLocationAt,
  resolveAvatarObstacles,
  sitOnSeat,
  standUpFromSeat,
  stepAvatarWalk,
} from './avatarWalk';

test('avatar spawns on open entrance road facing North (-Z) into campus', () => {
  const obstacles = buildCampusObstacles();
  const resolved = resolveAvatarObstacles(AVATAR_SPAWN.x, AVATAR_SPAWN.z, 0.55, obstacles);
  assert.equal(resolved.x, AVATAR_SPAWN.x);
  assert.equal(resolved.z, AVATAR_SPAWN.z);
  const pose = computeAvatarCameraPose(AVATAR_SPAWN);
  assert.ok(pose.camPos[2] > AVATAR_SPAWN.z, 'Camera starts behind avatar (+Z)');
  assert.ok(pose.camPos[1] > 2, 'Camera starts elevated above ground');
});

test('360-degree camera yaw rotates movement directions accurately', () => {
  const obstacles = buildCampusObstacles();

  const northStep = stepAvatarWalk(
    AVATAR_SPAWN,
    { forward: 1, right: 0, turnYaw: 0 },
    0.2,
    obstacles
  );
  assert.ok(northStep.z < AVATAR_SPAWN.z);
  assert.ok(Math.abs(northStep.x - AVATAR_SPAWN.x) < 1e-6);

  const eastCamState = { ...AVATAR_SPAWN, cameraYaw: Math.PI / 2 };
  const westStep = stepAvatarWalk(
    eastCamState,
    { forward: 1, right: 0, turnYaw: 0 },
    0.2,
    obstacles
  );
  assert.ok(westStep.x < eastCamState.x);

  const northCamState = { ...AVATAR_SPAWN, cameraYaw: Math.PI };
  const southStep = stepAvatarWalk(
    northCamState,
    { forward: 1, right: 0, turnYaw: 0 },
    0.2,
    obstacles
  );
  assert.ok(southStep.z > northCamState.z);
});

test('avatar can sprint faster and jump cleanly with gravity landing back on ground', () => {
  const obstacles = buildCampusObstacles();

  const walkStep = stepAvatarWalk(
    AVATAR_SPAWN,
    { forward: 1, right: 0, turnYaw: 0, sprint: false },
    0.1,
    obstacles
  );
  const sprintStep = stepAvatarWalk(
    AVATAR_SPAWN,
    { forward: 1, right: 0, turnYaw: 0, sprint: true },
    0.1,
    obstacles
  );
  const walkDist = AVATAR_SPAWN.z - walkStep.z;
  const sprintDist = AVATAR_SPAWN.z - sprintStep.z;
  assert.ok(sprintDist > walkDist * 1.5);
  assert.ok(Math.abs(walkDist - AVATAR_WALK_SPEED * 0.1) < 1e-4);
  assert.ok(Math.abs(sprintDist - AVATAR_SPRINT_SPEED * 0.1) < 1e-4);
  assert.equal(sprintStep.isSprinting, true);

  // Trigger jump
  let jumpState = stepAvatarWalk(
    AVATAR_SPAWN,
    { forward: 0, right: 0, turnYaw: 0, jump: true },
    0.05,
    obstacles
  );
  assert.equal(jumpState.isGrounded, false);
  assert.ok(jumpState.y > 0.2);

  // Simulate flight until landing back at y = 0
  for (let i = 0; i < 25; i++) {
    jumpState = stepAvatarWalk(
      jumpState,
      { forward: 0, right: 0, turnYaw: 0, jump: false },
      0.05,
      obstacles
    );
  }
  assert.equal(jumpState.isGrounded, true);
  assert.equal(jumpState.y, 0);
});

test('avatar can walk inside hollow buildings, climb stages, and still stops at solid walls', () => {
  const obstacles = buildCampusObstacles();

  // Building 1 & Building 2 through-corridors
  const b1Corr = resolveAvatarObstacles(-9.8, 7.0, 0.55, obstacles);
  assert.equal(b1Corr.x, -9.8);
  assert.equal(b1Corr.z, 7.0);

  const b2Corr = resolveAvatarObstacles(-25.3, -7.0, 0.55, obstacles);
  assert.equal(b2Corr.x, -25.3);
  assert.equal(b2Corr.z, -7.0);

  // Canteen: East doorway (-33.5, 21) and interior floor (-37, 21) are open, West outer wall blocks
  const canteenInside = resolveAvatarObstacles(-37, 21, 0.48, obstacles);
  assert.equal(canteenInside.x, -37);
  assert.equal(canteenInside.z, 21);
  assert.equal(getInteriorLocationAt(-37, 21), 'canteen');
  assert.equal(getFloorElevationAt(-37, 21), 0.75);

  const canteenWestWallHit = resolveAvatarObstacles(-40.4, 21, 0.48, obstacles);
  assert.ok(canteenWestWallHit.x !== -40.4);

  // Auditorium 1: open West doorway, central aisle, East raised stage, and attached South Restroom
  const aud1Aisle = resolveAvatarObstacles(25, 42, 0.48, obstacles);
  assert.equal(aud1Aisle.x, 25);
  assert.equal(aud1Aisle.z, 42);
  assert.equal(getInteriorLocationAt(25, 42), 'auditorium-1');
  assert.equal(getFloorElevationAt(25, 42), 0.45);
  assert.equal(getFloorElevationAt(32, 42), 1.17);

  const aud1Apron = resolveAvatarObstacles(17.5, 49, 0.48, obstacles);
  assert.equal(aud1Apron.x, 17.5);
  assert.equal(aud1Apron.z, 49);
  assert.equal(getFloorElevationAt(17.5, 49), 0.28);

  const aud1Restroom = resolveAvatarObstacles(22, 49, 0.48, obstacles);
  assert.equal(aud1Restroom.x, 22);
  assert.equal(aud1Restroom.z, 49);
  assert.equal(getInteriorLocationAt(22, 49), 'auditorium-1');

  // อาคารทับทิม open through shutter
  const tubtimInside = resolveAvatarObstacles(-32.4, 41, 0.48, obstacles);
  assert.equal(tubtimInside.x, -32.4);
  assert.equal(tubtimInside.z, 41);
  assert.equal(getInteriorLocationAt(-32.4, 41), 'multipurpose-1');

  // Restroom near B4 & Buddha Pavilion sanctuary terrace
  const rrB4 = resolveAvatarObstacles(7.5, -42.5, 0.48, obstacles);
  assert.equal(rrB4.x, 7.5);
  assert.equal(rrB4.z, -42.5);
  assert.equal(getInteriorLocationAt(7.5, -42.5), 'restroom-b4');
});

test('avatar can sit on nearby campus benches/chairs and stand up automatically on movement', () => {
  const obstacles = buildCampusObstacles();
  const seat = findNearestSeat(-15.5, 32.5);
  assert.ok(seat, 'Should detect futsal bench seat nearby');

  const seated = sitOnSeat(AVATAR_SPAWN, seat!);
  assert.equal(seated.isSitting, true);
  assert.equal(seated.seatId, seat!.id);
  assert.equal(seated.x, seat!.x);
  assert.equal(seated.z, seat!.z);

  // Orbiting camera while stationary keeps avatar seated
  const orbited = stepAvatarWalk(seated, { forward: 0, right: 0, turnYaw: 1 }, 0.1, obstacles);
  assert.equal(orbited.isSitting, true);
  assert.notEqual(orbited.cameraYaw, seated.cameraYaw);

  // Explicit standUpFromSeat restores standing pose
  const stood = standUpFromSeat(seated);
  assert.equal(stood.isSitting, false);
  assert.equal(stood.seatId, null);

  // Pressing walk while seated stands up automatically and moves
  const moved = stepAvatarWalk(seated, { forward: 1, right: 0, turnYaw: 0 }, 0.1, obstacles);
  assert.equal(moved.isSitting, false);
  assert.equal(moved.isMoving, true);
  assert.ok(CAMPUS_SEATS.length >= 20);
});

test('findNearestCampusLocation detects nearby landmark as avatar walks', () => {
  const nearGate = findNearestCampusLocation(0, 50);
  assert.equal(nearGate?.id, 'entrance-gate');

  const nearFlagpole = findNearestCampusLocation(-15.5, 20);
  assert.equal(nearFlagpole?.id, 'flagpole');
});
