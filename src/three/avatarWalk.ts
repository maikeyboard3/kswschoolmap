import { CAMPUS_LOCATIONS, type CampusLocation } from '../data/campusLocations';

export interface AvatarState {
  x: number;
  y: number;
  z: number;
  /** Vertical velocity (m/s) for jumping */
  vy: number;
  isGrounded: boolean;
  /** Facing angle of the 3D character mesh (radians, 0 = +Z) */
  facingYaw: number;
  /** 360-degree camera orbit yaw around the avatar (radians, 0 = camera at +Z looking -Z) */
  cameraYaw: number;
  /** Camera vertical pitch above horizon (radians) */
  cameraPitch: number;
  /** Third-person follow distance (meters) */
  cameraDistance: number;
  /** Walk/run cycle phase (radians) */
  walkPhase: number;
  /** True while actively moving horizontally this step */
  isMoving: boolean;
  /** True while sprinting */
  isSprinting: boolean;
}

export interface AvatarInput {
  /** +1 = forward (W/ArrowUp), -1 = backward (S/ArrowDown) */
  forward: number;
  /** +1 = strafe right (D/ArrowRight), -1 = strafe left (A/ArrowLeft) */
  right: number;
  /** +1 = rotate camera right, -1 = rotate camera left */
  turnYaw: number;
  /** Sprint multiplier (Shift or UI Sprint toggle) */
  sprint?: boolean;
  /** Trigger a jump when grounded (Space or UI Jump button) */
  jump?: boolean;
}

export interface ObstacleBox {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export const AVATAR_WALK_SPEED = 6.8;
export const AVATAR_SPRINT_SPEED = 12.5;
export const AVATAR_JUMP_VELOCITY = 7.6;
export const AVATAR_GRAVITY = 21.0;

export const AVATAR_SPAWN: AvatarState = {
  x: 0,
  y: 0,
  z: 47.5,
  vy: 0,
  isGrounded: true,
  facingYaw: Math.PI, // Facing North (-Z) down the central road into campus
  cameraYaw: 0, // Camera behind avatar (+Z), looking North (-Z)
  cameraPitch: 0.34,
  cameraDistance: 8.5,
  walkPhase: 0,
  isMoving: false,
  isSprinting: false,
};

const WALKABLE_FLAT_IDS = new Set([
  'entrance-gate',
  'basketball-court',
  'beach-volleyball-court',
  'futsal-court',
  'football-field',
  'petanque-court',
]);

export function buildCampusObstacles(
  locations: CampusLocation[] = CAMPUS_LOCATIONS
): ObstacleBox[] {
  const boxes: ObstacleBox[] = [];

  for (const loc of locations) {
    if (WALKABLE_FLAT_IDS.has(loc.id)) continue;

    if (loc.id === 'flagpole') {
      boxes.push({
        id: 'flagpole-stage',
        minX: -19.2,
        maxX: -11.8,
        minZ: 17.1,
        maxZ: 20.6,
      });
      continue;
    }

    if (loc.id === 'building-1') {
      boxes.push(
        {
          id: 'building-1-west',
          minX: -29.8,
          maxX: -11.2,
          minZ: 4.1,
          maxZ: 10.6,
        },
        {
          id: 'building-1-east',
          minX: -8.4,
          maxX: -4.2,
          minZ: 4.1,
          maxZ: 10.6,
        }
      );
      continue;
    }

    if (loc.id === 'building-2') {
      boxes.push(
        {
          id: 'building-2-west-stair',
          minX: -30.2,
          maxX: -26.6,
          minZ: -10.2,
          maxZ: -3.8,
        },
        {
          id: 'building-2-main',
          minX: -24.0,
          maxX: -4.2,
          minZ: -10.2,
          maxZ: -3.8,
        }
      );
      continue;
    }

    if (loc.id === 'salas-futsal') {
      boxes.push(
        {
          id: 'sala-north',
          minX: -26.1,
          maxX: -23.5,
          minZ: 21.5,
          maxZ: 24.1,
        },
        {
          id: 'sala-south',
          minX: -26.1,
          maxX: -23.5,
          minZ: 28.9,
          maxZ: 31.5,
        }
      );
      continue;
    }

    const halfW = loc.footprint[0] / 2;
    const halfD = loc.footprint[1] / 2;
    boxes.push({
      id: loc.id,
      minX: loc.position[0] - halfW,
      maxX: loc.position[0] + halfW,
      minZ: loc.position[2] - halfD,
      maxZ: loc.position[2] + halfD,
    });
  }

  return boxes;
}

export function resolveAvatarObstacles(
  x: number,
  z: number,
  radius: number,
  obstacles: ObstacleBox[]
): { x: number; z: number } {
  let rx = x;
  let rz = z;

  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < obstacles.length; i++) {
      const box = obstacles[i];
      const closestX = Math.max(box.minX, Math.min(rx, box.maxX));
      const closestZ = Math.max(box.minZ, Math.min(rz, box.maxZ));
      const dx = rx - closestX;
      const dz = rz - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        if (distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const push = radius - dist;
          rx += (dx / dist) * push;
          rz += (dz / dist) * push;
        } else {
          const penLeft = Math.abs(rx - box.minX);
          const penRight = Math.abs(box.maxX - rx);
          const penTop = Math.abs(rz - box.minZ);
          const penBot = Math.abs(box.maxZ - rz);
          const minPen = Math.min(penLeft, penRight, penTop, penBot);
          if (minPen === penLeft) rx = box.minX - radius;
          else if (minPen === penRight) rx = box.maxX + radius;
          else if (minPen === penTop) rz = box.minZ - radius;
          else rz = box.maxZ + radius;
        }
      }
    }
  }

  rx = Math.max(-58, Math.min(52, rx));
  const maxZAtX = Math.abs(rx) <= 3.4 ? 59.0 : 53.2;
  rz = Math.max(-59.5, Math.min(maxZAtX, rz));

  const t = (rz + 62) / 116;
  const westWallX = -34 + t * (-63 - -34) + 1.4;
  if (rx < westWallX) {
    rx = westWallX;
  }

  return { x: rx, z: rz };
}

function shortestAngleLerp(current: number, target: number, alpha: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * alpha;
}

export function stepAvatarWalk(
  prev: AvatarState,
  input: AvatarInput,
  dt: number,
  obstacles: ObstacleBox[]
): AvatarState {
  const safeDt = Math.min(0.1, Math.max(0, dt));
  const turnSpeed = 2.2;
  const cameraYaw = prev.cameraYaw - input.turnYaw * turnSpeed * safeDt;

  // Vertical jump & gravity integration
  let y = prev.y;
  let vy = prev.vy;
  let isGrounded = prev.isGrounded;

  if (input.jump && isGrounded) {
    vy = AVATAR_JUMP_VELOCITY;
    isGrounded = false;
  }

  if (!isGrounded || y > 0 || vy !== 0) {
    vy -= AVATAR_GRAVITY * safeDt;
    y += vy * safeDt;
    if (y <= 0) {
      y = 0;
      vy = 0;
      isGrounded = true;
    }
  }

  // Camera-relative XZ movement
  const fwdX = -Math.sin(cameraYaw);
  const fwdZ = -Math.cos(cameraYaw);
  const rightX = Math.cos(cameraYaw);
  const rightZ = -Math.sin(cameraYaw);

  let moveX = fwdX * input.forward + rightX * input.right;
  let moveZ = fwdZ * input.forward + rightZ * input.right;
  const len = Math.hypot(moveX, moveZ);

  if (len < 0.01) {
    return {
      ...prev,
      y,
      vy,
      isGrounded,
      cameraYaw,
      isMoving: false,
      isSprinting: Boolean(input.sprint),
    };
  }

  moveX /= len;
  moveZ /= len;

  const isSprinting = Boolean(input.sprint);
  const speed = isSprinting ? AVATAR_SPRINT_SPEED : AVATAR_WALK_SPEED;
  const rawX = prev.x + moveX * speed * safeDt;
  const rawZ = prev.z + moveZ * speed * safeDt;
  const resolved = resolveAvatarObstacles(rawX, rawZ, 0.55, obstacles);

  const targetFacing = Math.atan2(moveX, moveZ);
  const turnAlpha = 1 - Math.exp(-14 * safeDt);
  const facingYaw = shortestAngleLerp(prev.facingYaw, targetFacing, turnAlpha);

  return {
    ...prev,
    x: resolved.x,
    y,
    z: resolved.z,
    vy,
    isGrounded,
    facingYaw,
    cameraYaw,
    walkPhase: prev.walkPhase + safeDt * speed * 1.95,
    isMoving: true,
    isSprinting,
  };
}

export function computeAvatarCameraPose(state: AvatarState): {
  camPos: [number, number, number];
  lookAt: [number, number, number];
} {
  const horiz = state.cameraDistance * Math.cos(state.cameraPitch);
  const vert = state.cameraDistance * Math.sin(state.cameraPitch);
  const lookY = 1.45 + state.y * 0.65;
  const camX = state.x + horiz * Math.sin(state.cameraYaw);
  const camY = Math.max(1.1, lookY + vert);
  const camZ = state.z + horiz * Math.cos(state.cameraYaw);

  return {
    camPos: [camX, camY, camZ],
    lookAt: [state.x, lookY, state.z],
  };
}

export function findNearestCampusLocation(
  x: number,
  z: number,
  locations: CampusLocation[] = CAMPUS_LOCATIONS,
  maxDistance = 14
): CampusLocation | null {
  let best: CampusLocation | null = null;
  let bestDist = maxDistance;
  for (let i = 0; i < locations.length; i++) {
    const loc = locations[i];
    const d = Math.hypot(x - loc.position[0], z - loc.position[2]);
    if (d <= bestDist) {
      bestDist = d;
      best = loc;
    }
  }
  return best;
}
