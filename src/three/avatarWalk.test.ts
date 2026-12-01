import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AVATAR_SPRINT_SPEED,
  AVATAR_SPAWN,
  AVATAR_WALK_SPEED,
  buildCampusObstacles,
  computeAvatarCameraPose,
  findNearestCampusLocation,
  resolveAvatarObstacles,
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

test('avatar can walk through Building 1 and Building 2 open through-corridors but stops at solid walls', () => {
  const obstacles = buildCampusObstacles();

  const b1Corr = resolveAvatarObstacles(-9.8, 7.0, 0.55, obstacles);
  assert.equal(b1Corr.x, -9.8);
  assert.equal(b1Corr.z, 7.0);

  const b2Corr = resolveAvatarObstacles(-25.3, -7.0, 0.55, obstacles);
  assert.equal(b2Corr.x, -25.3);
  assert.equal(b2Corr.z, -7.0);

  const canteenHit = resolveAvatarObstacles(-37, 21, 0.55, obstacles);
  assert.ok(canteenHit.x !== -37 || canteenHit.z !== 21);
});

test('findNearestCampusLocation detects nearby landmark as avatar walks', () => {
  const nearGate = findNearestCampusLocation(0, 50);
  assert.equal(nearGate?.id, 'entrance-gate');

  const nearFlagpole = findNearestCampusLocation(-15.5, 20);
  assert.equal(nearFlagpole?.id, 'flagpole');
});
