export interface RoadRect {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  rotY?: number;
  y?: number;
  visualW?: number;
}

export interface HedgeRun {
  x: number;
  zMin: number;
  zMax: number;
}

const WEST_ROAD_LEN = Math.hypot(30, 128);
const WEST_ROAD_ANGLE = Math.atan2(30, 128);

export const CAMPUS_ROADS: RoadRect[] = [
  // Front (South) & West Perimeter Roads
  { id: 'front-road', x: -5, z: 60.5, w: 148, d: 5.8, rotY: 0, y: 0.03, visualW: 134 },
  {
    id: 'west-perimeter-road',
    x: -54,
    z: -2,
    w: 4.4,
    d: WEST_ROAD_LEN,
    rotY: -WEST_ROAD_ANGLE,
    y: 0.03,
  },
  // Central N-S Spine Road
  { id: 'spine-road', x: 0, z: 12, w: 3.8, d: 92, rotY: 0, y: 0.035 },
  // Building 1 & Building 2 Road Network
  { id: 'b1-b2-road', x: -16.3, z: -0.3, w: 34.6, d: 3.2, rotY: 0, y: 0.034 },
  { id: 'restroom-b2-apron', x: -34.2, z: -7, w: 2.6, d: 5.2, rotY: 0, y: 0.032 },
  { id: 'cross-road-futsal', x: -24.0, z: 35.0, w: 48.0, d: 3.0, rotY: 0, y: 0.033 },
  { id: 'b1-south-road', x: -17, z: 14.5, w: 34, d: 2.4, rotY: 0, y: 0.032 },
  { id: 'b1-corridor-south', x: -9.8, z: 12.6, w: 2.8, d: 3.6, rotY: 0, y: 0.032 },
  { id: 'b1-corridor-north', x: -9.8, z: 1.9, w: 2.8, d: 3.2, rotY: 0, y: 0.032 },
  { id: 'b2-corridor-south', x: -25.3, z: -2.1, w: 2.6, d: 3.6, rotY: 0, y: 0.032 },
  { id: 'b2-corridor-north', x: -25.3, z: -11.4, w: 2.6, d: 2.6, rotY: 0, y: 0.032 },
  { id: 'b2-north-road', x: -13.3, z: -13.0, w: 26.6, d: 2.4, rotY: 0, y: 0.032 },
  // West Zone Roads (Canteen, Tubtim, Moto Parking, Restrooms, MP2)
  { id: 'moto-ns-road', x: -25.2, z: 42.0, w: 2.6, d: 14.2, rotY: 0, y: 0.032 },
  { id: 'moto-driveway', x: -26.8, z: 47.2, w: 3.6, d: 3.8, rotY: 0, y: 0.032 },
  { id: 'mp-restroom-front-ns', x: -44.2, z: 40.5, w: 3.0, d: 11.4, rotY: 0, y: 0.032 },
  { id: 'mp2-west-link', x: -46.5, z: 39.5, w: 4.4, d: 3.2, rotY: 0, y: 0.032 },
  { id: 'mp1-east-link', x: -41.8, z: 41.0, w: 3.2, d: 3.0, rotY: 0, y: 0.032 },
  { id: 'west-ns-road', x: -32.2, z: 12.5, w: 2.8, d: 46, rotY: 0, y: 0.033 },
  { id: 'restroom-canteen-apron', x: -34.2, z: 7.5, w: 2.6, d: 5.2, rotY: 0, y: 0.032 },
  { id: 'canteen-south-link', x: -34.8, z: 29.8, w: 5.2, d: 2.4, rotY: 0, y: 0.032 },
  { id: 'canteen-north-link', x: -34.8, z: 12.2, w: 5.2, d: 2.4, rotY: 0, y: 0.032 },
  { id: 'teacher-west-path', x: -16.8, z: -18.0, w: 2.2, d: 10.0, rotY: 0, y: 0.032 },
  // Buddha Pavilion & Spirit House Walkways (from central spine road)
  { id: 'buddha-walkway', x: -2.4, z: 27.2, w: 2.2, d: 1.8, rotY: 0, y: 0.032 },
  { id: 'spirit-walkway', x: -2.6, z: 21.5, w: 2.4, d: 1.6, rotY: 0, y: 0.032 },
  // East Zone Roads (Auditoriums, Garage, Petanque aligned to B2, Water Tower, B4, East House)
  { id: 'aud1-road', x: 8, z: 42, w: 14, d: 2.8, rotY: 0, y: 0.032 },
  { id: 'aud1-restroom-walk', x: 16.4, z: 45.8, w: 3.2, d: 8.6, rotY: 0, y: 0.032 },
  { id: 'teacher-garage-driveway', x: 2.9, z: 7.0, w: 2.2, d: 5.2, rotY: 0, y: 0.032 },
  { id: 'petanque-road', x: 3.2, z: -7.0, w: 2.8, d: 2.4, rotY: 0, y: 0.032 },
  { id: 'water-tower-ew', x: 6.8, z: -30.2, w: 13.6, d: 3.4, rotY: 0, y: 0.032 },
  { id: 'water-tower-stub', x: 6.5, z: -28.2, w: 3.0, d: 1.6, rotY: 0, y: 0.032 },
  { id: 'restroom-b4-ns', x: 7.5, z: -36.4, w: 3.8, d: 9.6, rotY: 0, y: 0.032 },
  { id: 'aud2-flush-road', x: 24.0, z: -27.2, w: 24.0, d: 4.0, rotY: 0, y: 0.032 },
  { id: 'east-house-ns', x: 37.6, z: -23.6, w: 3.2, d: 11.2, rotY: 0, y: 0.032 },
  { id: 'east-house-driveway', x: 40.0, z: -20.0, w: 4.4, d: 3.0, rotY: 0, y: 0.032 },
  { id: 'b4-south-road', x: 24.0, z: -31.3, w: 22.0, d: 4.4, rotY: 0, y: 0.032 },
];

export const SPINE_HEDGE_RUNS: HedgeRun[] = [
  // West side (x = -2.25): gaps at Cross road (z=35), Buddha walkway (z=27.2), Spirit walkway (z=21.5), B1 South (z=14.5), B1-B2 (z=-0.3)
  { x: -2.25, zMin: 36.8, zMax: 52.6 },
  { x: -2.25, zMin: 28.4, zMax: 33.2 },
  { x: -2.25, zMin: 22.6, zMax: 25.9 },
  { x: -2.25, zMin: 16.0, zMax: 20.4 },
  { x: -2.25, zMin: 1.6, zMax: 13.0 },
  { x: -2.25, zMin: -3.8, zMax: -2.1 },
  // East side (x = +2.25): gaps at Aud 1 road (z=42) and Teacher Garage driveway (z=7)
  { x: 2.25, zMin: 43.7, zMax: 52.6 },
  { x: 2.25, zMin: 9.9, zMax: 40.3 },
  { x: 2.25, zMin: -3.8, zMax: 4.1 },
];

/**
 * All campus street lamp poles carefully positioned on roadside grass/curbs — never inside roads.
 */
export const CAMPUS_LAMP_LOCATIONS: Array<[number, number]> = [
  [-22, 56.8],
  [-8, 56.8],
  [8, 56.8],
  [24, 56.8],
  [-2.6, 46.0],
  [2.6, 34.0],
  [-2.6, 24.2],
  [2.6, 10.2],
  [-2.6, -4.0],
  [2.6, -18.0],
  [2.6, -33.2],
  [-23.1, 46.0],
  [-30.1, 25.0],
  [-23.5, 12.6],
  [-29.0, 2.0],
  [-12.0, 37.2],
  [12.0, 34.0],
  [12.0, 12.0],
  [2.6, -10.5],
  [11.2, -24.4],
  [35.2, -24.4],
  [24.0, -24.4],
  [-42.0, 32.8],
];

export function isPointOnRoad(
  px: number,
  pz: number,
  road: RoadRect,
  margin = 0.4
): boolean {
  const dx = px - road.x;
  const dz = pz - road.z;
  const angle = road.rotY ?? 0;
  // Rotate world offset into road's local frame (Three.js rotation.y rotates +Z toward +X)
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const localX = dx * cos - dz * sin;
  const localZ = dx * sin + dz * cos;
  return (
    Math.abs(localX) < road.w * 0.5 + margin &&
    Math.abs(localZ) < road.d * 0.5 + margin
  );
}

export function findLampsOnRoads(
  lamps: Array<[number, number]> = CAMPUS_LAMP_LOCATIONS,
  roads: RoadRect[] = CAMPUS_ROADS,
  margin = 0.35
): Array<{ index: number; x: number; z: number; roadId: string }> {
  const hits: Array<{ index: number; x: number; z: number; roadId: string }> = [];
  for (let i = 0; i < lamps.length; i++) {
    const [lx, lz] = lamps[i];
    for (let r = 0; r < roads.length; r++) {
      if (isPointOnRoad(lx, lz, roads[r], margin)) {
        hits.push({ index: i, x: lx, z: lz, roadId: roads[r].id });
      }
    }
  }
  return hits;
}
