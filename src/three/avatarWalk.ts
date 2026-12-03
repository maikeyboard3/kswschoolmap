import { CAMPUS_LOCATIONS, type CampusLocation } from '../data/campusLocations';
import { SPINE_HEDGE_RUNS } from './campusLayout';

export interface AvatarState {
  x: number;
  y: number;
  z: number;
  /** Vertical velocity (m/s) for jumping */
  vy: number;
  isGrounded: boolean;
  /** Current ground/plinth elevation beneath the avatar */
  floorY: number;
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
  /** True while seated on a bench/chair */
  isSitting: boolean;
  /** Active seat spot id when seated */
  seatId: string | null;
  /** Seat surface height above floorY when seated */
  seatHeight: number;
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

export interface FloorZone {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  elevation: number;
  /** If set, hides the corresponding building roof group while the avatar is inside */
  interiorLocationId?: string;
}

export interface SeatSpot {
  id: string;
  label: string;
  x: number;
  y: number;
  z: number;
  seatHeight: number;
  facingYaw: number;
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
  floorY: 0,
  facingYaw: Math.PI,
  cameraYaw: 0,
  cameraPitch: 0.34,
  cameraDistance: 8.5,
  walkPhase: 0,
  isMoving: false,
  isSprinting: false,
  isSitting: false,
  seatId: null,
  seatHeight: 0.45,
};

export const CAMPUS_SEATS: SeatSpot[] = [
  // Futsal Court white-tiled benches (5 spots facing North toward Futsal court)
  ...[-20.8, -18.2, -15.6, -13.0, -10.4].map((x, idx) => ({
    id: `seat-futsal-${idx + 1}`,
    label: 'ม้านั่งสนามฟุตซอล',
    x,
    y: 0.06,
    z: 32.7,
    seatHeight: 0.44,
    facingYaw: Math.PI,
  })),
  // Beach Volleyball Court white-tiled benches (3 spots facing South toward court)
  ...[-18.9, -16.2, -13.5].map((x, idx) => ({
    id: `seat-volleyball-${idx + 1}`,
    label: 'ม้านั่งวอลเลย์บอลชายหาด',
    x,
    y: 0.06,
    z: 37.55,
    seatHeight: 0.44,
    facingYaw: 0,
  })),
  // Rotated Rest Salas (salas-futsal) — West & East inner seating ledges
  {
    id: 'seat-sala-n-west',
    label: 'ศาลานั่งเล่น (เหนือ)',
    x: -25.68,
    y: 0.16,
    z: 22.8,
    seatHeight: 0.46,
    facingYaw: Math.PI / 2,
  },
  {
    id: 'seat-sala-n-east',
    label: 'ศาลานั่งเล่น (เหนือ)',
    x: -23.92,
    y: 0.16,
    z: 22.8,
    seatHeight: 0.46,
    facingYaw: -Math.PI / 2,
  },
  {
    id: 'seat-sala-s-west',
    label: 'ศาลานั่งเล่น (ใต้)',
    x: -25.68,
    y: 0.16,
    z: 30.2,
    seatHeight: 0.46,
    facingYaw: Math.PI / 2,
  },
  {
    id: 'seat-sala-s-east',
    label: 'ศาลานั่งเล่น (ใต้)',
    x: -23.92,
    y: 0.16,
    z: 30.2,
    seatHeight: 0.46,
    facingYaw: -Math.PI / 2,
  },
  // Marble tables & stools under Bodhi Tree behind Buddha Pavilion
  {
    id: 'seat-bodhi-marble-1',
    label: 'ม้าหินอ่อนใต้ต้นโพธิ์',
    x: -7.25,
    y: 0.04,
    z: 26.25,
    seatHeight: 0.42,
    facingYaw: 0,
  },
  {
    id: 'seat-bodhi-marble-2',
    label: 'ม้าหินอ่อนใต้ต้นโพธิ์',
    x: -7.25,
    y: 0.04,
    z: 29.25,
    seatHeight: 0.42,
    facingYaw: Math.PI,
  },
  // Building 1 Marble Bench outside General Admin
  {
    id: 'seat-b1-marble',
    label: 'ม้าหินอ่อนอาคาร 1',
    x: -17.4,
    y: 0.55,
    z: 10.72,
    seatHeight: 0.44,
    facingYaw: Math.PI,
  },
  // Building 4 Open Lobby Benches
  ...[-6, 0, 6].map((lx, idx) => ({
    id: `seat-b4-lobby-${idx + 1}`,
    label: 'ม้านั่งโถงอาคาร 4',
    x: 24 + lx,
    y: 0.45,
    z: -37.0,
    seatHeight: 0.42,
    facingYaw: 0,
  })),
  // Canteen Interior Dining Benches
  ...[0, 1, 2, 3].map((row) => ({
    id: `seat-canteen-${row + 1}`,
    label: 'ที่นั่งโรงอาหาร',
    x: -36.2,
    y: 0.75,
    z: 16.5 + row * 2.6,
    seatHeight: 0.42,
    facingYaw: -Math.PI / 2,
  })),
  // Auditorium 1 Interior Chairs (either side of main center aisle facing East stage)
  {
    id: 'seat-aud1-1',
    label: 'เก้าอี้หอประชุม 1',
    x: 21.5,
    y: 0.45,
    z: 39.6,
    seatHeight: 0.44,
    facingYaw: Math.PI / 2,
  },
  {
    id: 'seat-aud1-2',
    label: 'เก้าอี้หอประชุม 1',
    x: 21.5,
    y: 0.45,
    z: 44.4,
    seatHeight: 0.44,
    facingYaw: Math.PI / 2,
  },
  // Auditorium 2 Interior Chairs
  {
    id: 'seat-aud2-1',
    label: 'เก้าอี้หอประชุม 2',
    x: 21.5,
    y: 0.45,
    z: -22.4,
    seatHeight: 0.44,
    facingYaw: Math.PI / 2,
  },
  {
    id: 'seat-aud2-2',
    label: 'เก้าอี้หอประชุม 2',
    x: 21.5,
    y: 0.45,
    z: -17.6,
    seatHeight: 0.44,
    facingYaw: Math.PI / 2,
  },
  // Petanque Court Bench (aligned to Building 2 at z = -7)
  {
    id: 'seat-petanque',
    label: 'ม้านั่งสนามเปตอง',
    x: 11.05,
    y: 0.04,
    z: -7.0,
    seatHeight: 0.45,
    facingYaw: -Math.PI / 2,
  },
  // Giant Rain Tree Circular Bench
  {
    id: 'seat-raintree',
    label: 'ม้านั่งใต้ต้นก้ามปูยักษ์',
    x: -8.5,
    y: 0.04,
    z: -17.85,
    seatHeight: 0.46,
    facingYaw: 0,
  },
];

export const CAMPUS_FLOOR_ZONES: FloorZone[] = [
  // Flagpole stage deck & front steps
  { id: 'flagpole-deck', minX: -19.7, maxX: -11.3, minZ: 17.4, maxZ: 20.1, elevation: 0.88 },
  { id: 'flagpole-steps', minX: -19.7, maxX: -11.3, minZ: 20.1, maxZ: 21.05, elevation: 0.44 },
  // Buddha Pavilion interior plinth & terrace
  {
    id: 'buddha-interior',
    minX: -6.2,
    maxX: -2.6,
    minZ: 25.4,
    maxZ: 29.0,
    elevation: 0.24,
    interiorLocationId: 'buddha-pavilion',
  },
  // Spirit House stepped base
  { id: 'spirit-base', minX: -5.8, maxX: -3.4, minZ: 19.9, maxZ: 23.1, elevation: 0.2 },
  // Rotated Rest Salas
  {
    id: 'sala-n-floor',
    minX: -26.2,
    maxX: -23.4,
    minZ: 21.45,
    maxZ: 24.15,
    elevation: 0.16,
    interiorLocationId: 'salas-futsal',
  },
  {
    id: 'sala-s-floor',
    minX: -26.2,
    maxX: -23.4,
    minZ: 28.85,
    maxZ: 31.55,
    elevation: 0.16,
    interiorLocationId: 'salas-futsal',
  },
  // Building 1 & Building 2 plinths/corridors
  { id: 'b1-plinth', minX: -30.2, maxX: -3.8, minZ: 3.4, maxZ: 11.2, elevation: 0.55 },
  { id: 'b2-plinth', minX: -30.2, maxX: -3.8, minZ: -10.6, maxZ: -3.4, elevation: 0.55 },
  // Building 4 open ground-floor lobby
  { id: 'b4-lobby', minX: 13.1, maxX: 34.9, minZ: -41.0, maxZ: -33.0, elevation: 0.45 },
  // Canteen floor + East staircase
  {
    id: 'canteen-floor',
    minX: -40.7,
    maxX: -33.3,
    minZ: 13.0,
    maxZ: 29.0,
    elevation: 0.75,
    interiorLocationId: 'canteen',
  },
  { id: 'canteen-stairs-e', minX: -33.3, maxX: -32.3, minZ: 19.0, maxZ: 23.0, elevation: 0.36 },
  // อาคารทับทิม (MP1)
  {
    id: 'mp1-floor',
    minX: -40.7,
    maxX: -27.3,
    minZ: 37.1,
    maxZ: 44.9,
    elevation: 0.24,
    interiorLocationId: 'multipurpose-1',
  },
  // อาคารอเนกประสงค์ 2 (MP2)
  {
    id: 'mp2-floor',
    minX: -55.2,
    maxX: -47.8,
    minZ: 31.3,
    maxZ: 44.7,
    elevation: 0.28,
    interiorLocationId: 'multipurpose-2',
  },
  // Auditorium 1 East Stage (higher than main floor — listed BEFORE main floor or matched by max!)
  {
    id: 'aud1-stage',
    minX: 30.2,
    maxX: 34.5,
    minZ: 37.0,
    maxZ: 47.0,
    elevation: 1.17,
    interiorLocationId: 'auditorium-1',
  },
  {
    id: 'aud1-stage-steps',
    minX: 29.4,
    maxX: 30.2,
    minZ: 37.0,
    maxZ: 47.0,
    elevation: 0.82,
    interiorLocationId: 'auditorium-1',
  },
  {
    id: 'aud1-floor',
    minX: 14.9,
    maxX: 34.9,
    minZ: 36.5,
    maxZ: 47.5,
    elevation: 0.45,
    interiorLocationId: 'auditorium-1',
  },
  // Auditorium 1 Attached South Restroom & West-protruding exterior concrete floor
  {
    id: 'aud1-restroom-floor',
    minX: 16.5,
    maxX: 27.6,
    minZ: 47.3,
    maxZ: 51.3,
    elevation: 0.28,
    interiorLocationId: 'auditorium-1',
  },
  // Auditorium 2 East Stage + Floor
  {
    id: 'aud2-stage',
    minX: 30.6,
    maxX: 35.0,
    minZ: -25.0,
    maxZ: -15.0,
    elevation: 1.17,
    interiorLocationId: 'auditorium-2',
  },
  {
    id: 'aud2-floor',
    minX: 14.4,
    maxX: 35.6,
    minZ: -25.6,
    maxZ: -14.4,
    elevation: 0.45,
    interiorLocationId: 'auditorium-2',
  },
  // Standalone Restrooms (all 4 walkable inside!)
  {
    id: 'restroom-canteen-floor',
    minX: -39.0,
    maxX: -35.0,
    minZ: 4.8,
    maxZ: 10.2,
    elevation: 0.28,
    interiorLocationId: 'restroom-canteen',
  },
  {
    id: 'restroom-b2-floor',
    minX: -39.0,
    maxX: -35.0,
    minZ: -9.7,
    maxZ: -4.3,
    elevation: 0.28,
    interiorLocationId: 'restroom-b2',
  },
  {
    id: 'restroom-front-floor',
    minX: -46.9,
    maxX: -41.5,
    minZ: 46.2,
    maxZ: 50.2,
    elevation: 0.28,
    interiorLocationId: 'restroom-front',
  },
  {
    id: 'restroom-b4-floor',
    minX: 4.8,
    maxX: 10.2,
    minZ: -44.5,
    maxZ: -40.5,
    elevation: 0.28,
    interiorLocationId: 'restroom-b4',
  },
  // Motorcycle parking & Teacher garage slabs
  { id: 'moto-slab', minX: -40.5, maxX: -27.5, minZ: 45.4, maxZ: 49.0, elevation: 0.16 },
  { id: 'garage-slab', minX: 3.8, maxX: 9.2, minZ: 3.8, maxZ: 10.2, elevation: 0.16 },
];

export function getFloorElevationAt(x: number, z: number): number {
  let maxY = 0;
  for (let i = 0; i < CAMPUS_FLOOR_ZONES.length; i++) {
    const f = CAMPUS_FLOOR_ZONES[i];
    if (x >= f.minX && x <= f.maxX && z >= f.minZ && z <= f.maxZ) {
      if (f.elevation > maxY) maxY = f.elevation;
    }
  }
  return maxY;
}

export function getInteriorLocationAt(x: number, z: number): string | null {
  for (let i = 0; i < CAMPUS_FLOOR_ZONES.length; i++) {
    const f = CAMPUS_FLOOR_ZONES[i];
    if (f.interiorLocationId && x >= f.minX && x <= f.maxX && z >= f.minZ && z <= f.maxZ) {
      return f.interiorLocationId;
    }
  }
  return null;
}

export function findNearestSeat(
  x: number,
  z: number,
  maxDistance = 1.75
): SeatSpot | null {
  let best: SeatSpot | null = null;
  let bestDist = maxDistance;
  for (let i = 0; i < CAMPUS_SEATS.length; i++) {
    const seat = CAMPUS_SEATS[i];
    const d = Math.hypot(x - seat.x, z - seat.z);
    if (d <= bestDist) {
      bestDist = d;
      best = seat;
    }
  }
  return best;
}

const WALKABLE_FLAT_IDS = new Set([
  'entrance-gate',
  'basketball-court',
  'beach-volleyball-court',
  'futsal-court',
  'football-field',
  'petanque-court',
]);

function addHollowHallObstacles(
  boxes: ObstacleBox[],
  prefix: string,
  cx: number,
  cz: number,
  w: number,
  d: number,
  openSide: 'west' | 'east' | 'north' | 'south',
  doorHalfSpan: number
) {
  const halfW = w / 2;
  const halfD = d / 2;
  const t = 0.28;

  if (openSide !== 'north') {
    boxes.push({ id: `${prefix}-n`, minX: cx - halfW, maxX: cx + halfW, minZ: cz - halfD, maxZ: cz - halfD + t });
  } else {
    boxes.push({ id: `${prefix}-nw`, minX: cx - halfW, maxX: cx - doorHalfSpan, minZ: cz - halfD, maxZ: cz - halfD + t });
    boxes.push({ id: `${prefix}-ne`, minX: cx + doorHalfSpan, maxX: cx + halfW, minZ: cz - halfD, maxZ: cz - halfD + t });
  }

  if (openSide !== 'south') {
    boxes.push({ id: `${prefix}-s`, minX: cx - halfW, maxX: cx + halfW, minZ: cz + halfD - t, maxZ: cz + halfD });
  } else {
    boxes.push({ id: `${prefix}-sw`, minX: cx - halfW, maxX: cx - doorHalfSpan, minZ: cz + halfD - t, maxZ: cz + halfD });
    boxes.push({ id: `${prefix}-se`, minX: cx + doorHalfSpan, maxX: cx + halfW, minZ: cz + halfD - t, maxZ: cz + halfD });
  }

  if (openSide !== 'west') {
    boxes.push({ id: `${prefix}-w`, minX: cx - halfW, maxX: cx - halfW + t, minZ: cz - halfD, maxZ: cz + halfD });
  } else {
    boxes.push({ id: `${prefix}-wn`, minX: cx - halfW, maxX: cx - halfW + t, minZ: cz - halfD, maxZ: cz - doorHalfSpan });
    boxes.push({ id: `${prefix}-ws`, minX: cx - halfW, maxX: cx - halfW + t, minZ: cz + doorHalfSpan, maxZ: cz + halfD });
  }

  if (openSide !== 'east') {
    boxes.push({ id: `${prefix}-e`, minX: cx + halfW - t, maxX: cx + halfW, minZ: cz - halfD, maxZ: cz + halfD });
  } else {
    boxes.push({ id: `${prefix}-en`, minX: cx + halfW - t, maxX: cx + halfW, minZ: cz - halfD, maxZ: cz - doorHalfSpan });
    boxes.push({ id: `${prefix}-es`, minX: cx + halfW - t, maxX: cx + halfW, minZ: cz + doorHalfSpan, maxZ: cz + halfD });
  }
}

export function buildCampusObstacles(
  locations: CampusLocation[] = CAMPUS_LOCATIONS
): ObstacleBox[] {
  const boxes: ObstacleBox[] = [];

  for (const loc of locations) {
    if (WALKABLE_FLAT_IDS.has(loc.id)) continue;

    if (loc.id === 'flagpole') {
      // Only central flagpole pedestal & side railings; deck itself is walkable!
      boxes.push(
        { id: 'flagpole-pedestal', minX: -16.3, maxX: -14.7, minZ: 17.5, maxZ: 18.8 },
        { id: 'flagpole-rail-w', minX: -19.65, maxX: -19.35, minZ: 17.4, maxZ: 20.0 },
        { id: 'flagpole-rail-e', minX: -11.65, maxX: -11.35, minZ: 17.4, maxZ: 20.0 }
      );
      continue;
    }

    if (loc.id === 'buddha-pavilion') {
      // Balustrade perimeter with open East doorway (z: 26.5..27.9) & Buddha lotus altar inside!
      const cx = loc.position[0];
      const cz = loc.position[2];
      addHollowHallObstacles(boxes, 'buddha-balustrade', cx, cz, 3.6, 3.6, 'east', 0.72);
      boxes.push({
        id: 'buddha-altar',
        minX: cx - 1.3,
        maxX: cx + 0.15,
        minZ: cz - 0.85,
        maxZ: cz + 0.85,
      });
      continue;
    }

    if (loc.id === 'spirit-house') {
      // Two shrines on stepped base — front open approach walkable
      boxes.push({
        id: 'spirit-shrines',
        minX: loc.position[0] - 0.85,
        maxX: loc.position[0] + 0.25,
        minZ: loc.position[2] - 1.15,
        maxZ: loc.position[2] + 1.15,
      });
      continue;
    }

    if (loc.id === 'building-1') {
      // Through-corridor (-11.2..-8.4), Academic Affairs lobby & Gen Admin open bays, plus front awning/stairs
      boxes.push(
        { id: 'b1-west-infirmary', minX: -29.8, maxX: -20.6, minZ: 4.1, maxZ: 8.8 },
        { id: 'b1-mid-core', minX: -20.6, maxX: -11.2, minZ: 4.1, maxZ: 8.5 },
        { id: 'b1-east-av', minX: -15.4, maxX: -11.2, minZ: 4.1, maxZ: 8.5 },
        { id: 'b1-acad-back', minX: -8.4, maxX: -4.2, minZ: 4.1, maxZ: 8.2 }
      );
      continue;
    }

    if (loc.id === 'building-2') {
      // Open West through-corridor (-26.6..-24.0) + walkable front corridor along +Z
      boxes.push(
        { id: 'b2-west-stair', minX: -30.2, maxX: -26.6, minZ: -10.2, maxZ: -5.4 },
        { id: 'b2-main', minX: -24.0, maxX: -4.2, minZ: -10.2, maxZ: -5.4 }
      );
      continue;
    }

    if (loc.id === 'building-4') {
      // Spacious open ground-floor lobby: only columns, central stairwell core & lobby benches!
      for (let cx = -9.5; cx <= 9.5; cx += 3.8) {
        [-3.1, 3.1].forEach((cz, idx) => {
          boxes.push({
            id: `b4-col-${cx}-${idx}`,
            minX: 24 + cx - 0.3,
            maxX: 24 + cx + 0.3,
            minZ: -37 + cz - 0.3,
            maxZ: -37 + cz + 0.3,
          });
        });
      }
      boxes.push({ id: 'b4-stair-core', minX: 22.3, maxX: 25.7, minZ: -34.4, maxZ: -32.9 });
      continue;
    }

    if (loc.id === 'salas-futsal') {
      // Rotated 90°: seating benches along West & East edges, North & South openings completely walkable!
      [-24.8].forEach((sx) => {
        [22.8, 30.2].forEach((sz, idx) => {
          boxes.push(
            { id: `sala-${idx}-w`, minX: sx - 1.25, maxX: sx - 0.92, minZ: sz - 1.05, maxZ: sz + 1.05 },
            { id: `sala-${idx}-e`, minX: sx + 0.92, maxX: sx + 1.25, minZ: sz - 1.05, maxZ: sz + 1.05 }
          );
        });
      });
      continue;
    }

    if (loc.id === 'auditorium-1') {
      // Main hall hollow walls (open 3.4m West entrance at z=42) + attached South Restroom (open West door at x=19.5, z=49)
      addHollowHallObstacles(boxes, 'aud1', 25, 42, 19.5, 10.6, 'west', 1.75);
      // Interior seating blocks leaving wide central aisle (z: 40.4..43.6) & front stage area (x: 28.0..30.2) open
      boxes.push(
        { id: 'aud1-seats-n', minX: 19.8, maxX: 27.6, minZ: 38.0, maxZ: 40.2 },
        { id: 'aud1-seats-s', minX: 19.8, maxX: 27.6, minZ: 43.8, maxZ: 46.0 },
        { id: 'aud1-backdrop', minX: 34.0, maxX: 34.7, minZ: 37.5, maxZ: 46.5 }
      );
      // South attached restroom (x: 19.5..27.5, z: 47.3..50.7), entrance facing West!
      boxes.push(
        { id: 'aud1-rr-s', minX: 19.5, maxX: 27.5, minZ: 50.45, maxZ: 50.75 },
        { id: 'aud1-rr-e', minX: 27.2, maxX: 27.55, minZ: 47.3, maxZ: 50.7 },
        { id: 'aud1-rr-w-top', minX: 19.45, maxX: 19.75, minZ: 47.3, maxZ: 48.1 },
        { id: 'aud1-rr-w-bot', minX: 19.45, maxX: 19.75, minZ: 49.9, maxZ: 50.7 },
        { id: 'aud1-rr-stall-div', minX: 24.4, maxX: 27.2, minZ: 48.85, maxZ: 49.15 }
      );
      continue;
    }

    if (loc.id === 'auditorium-2') {
      addHollowHallObstacles(boxes, 'aud2', 25, -20, 20.5, 10.6, 'west', 1.75);
      boxes.push(
        { id: 'aud2-seats-n', minX: 19.6, maxX: 27.8, minZ: -24.0, maxZ: -21.8 },
        { id: 'aud2-seats-s', minX: 19.6, maxX: 27.8, minZ: -18.2, maxZ: -16.0 }
      );
      continue;
    }

    if (loc.id === 'multipurpose-1') {
      // อาคารทับทิม (-34, 41, 13.0 x 7.4): Open roll-up shutter at world x = -33.7 .. -31.1 on BOTH North & South!
      const cx = -34.0;
      const cz = 41.0;
      const t = 0.3;
      boxes.push(
        { id: 'mp1-w', minX: cx - 6.5, maxX: cx - 6.2, minZ: cz - 3.7, maxZ: cz + 3.7 },
        { id: 'mp1-e', minX: cx + 6.2, maxX: cx + 6.5, minZ: cz - 3.7, maxZ: cz + 3.7 },
        { id: 'mp1-nw', minX: cx - 6.5, maxX: -33.7, minZ: cz - 3.7, maxZ: cz - 3.7 + t },
        { id: 'mp1-ne', minX: -31.1, maxX: cx + 6.5, minZ: cz - 3.7, maxZ: cz - 3.7 + t },
        { id: 'mp1-sw', minX: cx - 6.5, maxX: -33.7, minZ: cz + 3.7 - t, maxZ: cz + 3.7 },
        { id: 'mp1-se', minX: -31.1, maxX: cx + 6.5, minZ: cz + 3.7 - t, maxZ: cz + 3.7 }
      );
      continue;
    }

    if (loc.id === 'multipurpose-2') {
      // (-51.5, 38, rotY=PI/2 => widthX=7.0, depthZ=13.0), wide East door open!
      addHollowHallObstacles(boxes, 'mp2', -51.5, 38, 7.0, 13.0, 'east', 1.35);
      continue;
    }

    if (loc.id === 'canteen') {
      // (-37, 21, 7.0 x 15.6): Open East center stair doorway, open North & South ends, interior tables walkable around!
      const cx = -37.0;
      const cz = 21.0;
      boxes.push(
        { id: 'ct-w', minX: cx - 3.5, maxX: cx - 3.2, minZ: cz - 7.8, maxZ: cz + 7.8 },
        { id: 'ct-en', minX: cx + 3.2, maxX: cx + 3.5, minZ: cz - 7.8, maxZ: cz - 1.7 },
        { id: 'ct-es', minX: cx + 3.2, maxX: cx + 3.5, minZ: cz + 1.7, maxZ: cz + 7.8 },
        { id: 'ct-nw', minX: cx - 3.5, maxX: cx - 1.3, minZ: cz - 7.8, maxZ: cz - 7.5 },
        { id: 'ct-ne', minX: cx + 1.3, maxX: cx + 3.5, minZ: cz - 7.8, maxZ: cz - 7.5 },
        { id: 'ct-sw', minX: cx - 3.5, maxX: cx - 1.3, minZ: cz + 7.5, maxZ: cz + 7.8 },
        { id: 'ct-se', minX: cx + 1.3, maxX: cx + 3.5, minZ: cz + 7.5, maxZ: cz + 7.8 },
        { id: 'ct-tanks', minX: cx - 4.9, maxX: cx - 3.6, minZ: cz - 5.1, maxZ: cz + 1.8 }
      );
      continue;
    }

    if (loc.id === 'restroom-canteen' || loc.id === 'restroom-b2') {
      // Rotated +PI/2 -> front door faces East (+X)
      addHollowHallObstacles(boxes, loc.id, loc.position[0], loc.position[2], 3.4, 5.0, 'east', 1.05);
      continue;
    }

    if (loc.id === 'restroom-front') {
      // Rotated PI -> front door faces North (-Z)
      addHollowHallObstacles(boxes, loc.id, loc.position[0], loc.position[2], 5.0, 3.4, 'north', 1.05);
      continue;
    }

    if (loc.id === 'restroom-b4') {
      // Front door faces South (+Z)
      addHollowHallObstacles(boxes, loc.id, loc.position[0], loc.position[2], 5.0, 3.4, 'south', 1.05);
      continue;
    }

    if (loc.id === 'motorcycle-parking') {
      // Open East Gate (-27.7) — North, South & West cage walls only
      addHollowHallObstacles(boxes, 'moto', -34.0, 47.2, 12.6, 3.5, 'east', 1.6);
      continue;
    }

    if (loc.id === 'teacher-garage') {
      // Open West driveway (-X) — parked cars & East back posts
      boxes.push({ id: 'garage-cars', minX: 5.5, maxX: 9.0, minZ: 4.1, maxZ: 9.9 });
      continue;
    }

    if (loc.id === 'giant-rain-tree') {
      // Trunk + round bench core only; outer bench rim approachable for sitting
      boxes.push({ id: 'raintree-core', minX: -9.8, maxX: -7.2, minZ: -21.3, maxZ: -18.7 });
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

  // Spine Road ornamental hedge strips (road & walkway gaps remain open)
  SPINE_HEDGE_RUNS.forEach((run, idx) => {
    boxes.push({
      id: `spine-hedge-${idx}`,
      minX: run.x - 0.34,
      maxX: run.x + 0.34,
      minZ: run.zMin,
      maxZ: run.zMax,
    });
  });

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

export function sitOnSeat(prev: AvatarState, seat: SeatSpot): AvatarState {
  return {
    ...prev,
    x: seat.x,
    y: seat.y,
    z: seat.z,
    vy: 0,
    isGrounded: true,
    floorY: seat.y,
    facingYaw: seat.facingYaw,
    isMoving: false,
    isSprinting: false,
    isSitting: true,
    seatId: seat.id,
    seatHeight: seat.seatHeight,
  };
}

export function standUpFromSeat(prev: AvatarState): AvatarState {
  if (!prev.isSitting) return prev;
  const stepOutDist = 0.55;
  const outX = prev.x + Math.sin(prev.facingYaw) * stepOutDist;
  const outZ = prev.z + Math.cos(prev.facingYaw) * stepOutDist;
  const floorY = getFloorElevationAt(outX, outZ);
  return {
    ...prev,
    x: outX,
    z: outZ,
    y: floorY,
    floorY,
    isSitting: false,
    seatId: null,
  };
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

  const fwdX = -Math.sin(cameraYaw);
  const fwdZ = -Math.cos(cameraYaw);
  const rightX = Math.cos(cameraYaw);
  const rightZ = -Math.sin(cameraYaw);

  let moveX = fwdX * input.forward + rightX * input.right;
  let moveZ = fwdZ * input.forward + rightZ * input.right;
  const len = Math.hypot(moveX, moveZ);

  // If currently seated and no movement or jump is pressed, stay seated while allowing 360° camera orbit
  if (prev.isSitting && len < 0.01 && !input.jump) {
    return {
      ...prev,
      cameraYaw,
      isMoving: false,
      isSprinting: false,
    };
  }

  // Stand up automatically if player moves or jumps while seated
  const activeBase = prev.isSitting ? standUpFromSeat(prev) : prev;

  // Compute current floor elevation under avatar
  const targetFloor = getFloorElevationAt(activeBase.x, activeBase.z);

  // Vertical jump & gravity integration relative to floorY
  let y = activeBase.y;
  let vy = activeBase.vy;
  let isGrounded = activeBase.isGrounded;

  if (input.jump && isGrounded) {
    vy = AVATAR_JUMP_VELOCITY;
    isGrounded = false;
  }

  if (!isGrounded || y > targetFloor || vy !== 0) {
    vy -= AVATAR_GRAVITY * safeDt;
    y += vy * safeDt;
    if (y <= targetFloor) {
      y = targetFloor;
      vy = 0;
      isGrounded = true;
    }
  } else {
    y = targetFloor;
  }

  if (len < 0.01) {
    return {
      ...activeBase,
      y,
      vy,
      isGrounded,
      floorY: targetFloor,
      cameraYaw,
      isMoving: false,
      isSprinting: Boolean(input.sprint),
    };
  }

  moveX /= len;
  moveZ /= len;

  const isSprinting = Boolean(input.sprint);
  const speed = isSprinting ? AVATAR_SPRINT_SPEED : AVATAR_WALK_SPEED;
  const rawX = activeBase.x + moveX * speed * safeDt;
  const rawZ = activeBase.z + moveZ * speed * safeDt;
  const resolved = resolveAvatarObstacles(rawX, rawZ, 0.48, obstacles);

  const nextFloor = getFloorElevationAt(resolved.x, resolved.z);
  if (isGrounded) {
    y = nextFloor;
  } else if (y < nextFloor) {
    y = nextFloor;
    vy = 0;
    isGrounded = true;
  }

  const targetFacing = Math.atan2(moveX, moveZ);
  const turnAlpha = 1 - Math.exp(-14 * safeDt);
  const facingYaw = shortestAngleLerp(activeBase.facingYaw, targetFacing, turnAlpha);

  return {
    ...activeBase,
    x: resolved.x,
    y,
    z: resolved.z,
    vy,
    isGrounded,
    floorY: nextFloor,
    facingYaw,
    cameraYaw,
    walkPhase: activeBase.walkPhase + safeDt * speed * 1.95,
    isMoving: true,
    isSprinting,
    isSitting: false,
    seatId: null,
  };
}

export function computeAvatarCameraPose(state: AvatarState): {
  camPos: [number, number, number];
  lookAt: [number, number, number];
} {
  const insideId = getInteriorLocationAt(state.x, state.z);
  const effDist = insideId ? Math.min(state.cameraDistance, 5.4) : state.cameraDistance;
  const horiz = effDist * Math.cos(state.cameraPitch);
  const vert = effDist * Math.sin(state.cameraPitch);
  const bodyCenterOffset = state.isSitting ? 1.05 : 1.45;
  const lookY = state.floorY + bodyCenterOffset + Math.max(0, state.y - state.floorY) * 0.65;
  const camX = state.x + horiz * Math.sin(state.cameraYaw);
  const camY = Math.max(state.floorY + 1.05, lookY + vert);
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
