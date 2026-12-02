import { CAMPUS_LOCATIONS, type CampusLocation } from '../data/campusLocations';

export interface Map2DBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  paddingLeft: number;
  paddingRight: number;
  paddingTop: number;
  paddingBottom: number;
}

export const DEFAULT_MAP_2D_WIDTH = 2200;
export const DEFAULT_MAP_2D_HEIGHT = 1880;

export const DEFAULT_MAP_2D_BOUNDS: Map2DBounds = {
  minX: -66,
  maxX: 58,
  minZ: -65,
  maxZ: 66,
  paddingLeft: 90,
  paddingRight: 90,
  paddingTop: 155,
  paddingBottom: 155,
};

export interface Map2DPoint {
  x: number;
  y: number;
}

export interface Map2DLabelItem {
  id: string;
  label: string;
  worldX: number;
  worldZ: number;
  accentColor: string;
  offsetX?: number;
  offsetY?: number;
}

/**
 * Pure projection from 3D world (X, Z) coordinates to 2D architectural map canvas pixels.
 */
export function worldToMap2D(
  worldX: number,
  worldZ: number,
  canvasWidth = DEFAULT_MAP_2D_WIDTH,
  canvasHeight = DEFAULT_MAP_2D_HEIGHT,
  bounds: Map2DBounds = DEFAULT_MAP_2D_BOUNDS
): Map2DPoint {
  const worldW = bounds.maxX - bounds.minX;
  const worldH = bounds.maxZ - bounds.minZ;
  const drawW = canvasWidth - bounds.paddingLeft - bounds.paddingRight;
  const drawH = canvasHeight - bounds.paddingTop - bounds.paddingBottom;

  const scale = Math.min(drawW / worldW, drawH / worldH);
  const actualW = worldW * scale;
  const actualH = worldH * scale;
  const originX = bounds.paddingLeft + (drawW - actualW) * 0.5;
  const originY = bounds.paddingTop + (drawH - actualH) * 0.5;

  return {
    x: originX + (worldX - bounds.minX) * scale,
    y: originY + (worldZ - bounds.minZ) * scale,
  };
}

export function getMap2DScale(
  canvasWidth = DEFAULT_MAP_2D_WIDTH,
  canvasHeight = DEFAULT_MAP_2D_HEIGHT,
  bounds: Map2DBounds = DEFAULT_MAP_2D_BOUNDS
): number {
  const worldW = bounds.maxX - bounds.minX;
  const worldH = bounds.maxZ - bounds.minZ;
  const drawW = canvasWidth - bounds.paddingLeft - bounds.paddingRight;
  const drawH = canvasHeight - bounds.paddingTop - bounds.paddingBottom;
  return Math.min(drawW / worldW, drawH / worldH);
}

const LABEL_OFFSETS: Record<string, { dx: number; dy: number }> = {
  'salas-futsal': { dx: -26, dy: -4 },
  'buddha-pavilion': { dx: 12, dy: 24 },
  'spirit-house': { dx: 12, dy: -22 },
  'beach-volleyball-court': { dx: -10, dy: -16 },
  'basketball-court': { dx: 14, dy: 16 },
  'motorcycle-parking': { dx: 0, dy: 24 },
  'restroom-front': { dx: 0, dy: 24 },
  'school-sign': { dx: 0, dy: 28 },
  'entrance-gate': { dx: 0, dy: 30 },
  flagpole: { dx: 0, dy: -22 },
  'teacher-house-east': { dx: 0, dy: -28 },
};

export function getCampus2DMapLabels(
  locations: CampusLocation[] = CAMPUS_LOCATIONS
): Map2DLabelItem[] {
  return locations.map((loc) => {
    const off = LABEL_OFFSETS[loc.id];
    return {
      id: loc.id,
      label: loc.shortName,
      worldX: loc.position[0],
      worldZ: loc.position[2],
      accentColor: loc.accentColor,
      offsetX: off?.dx ?? 0,
      offsetY: off?.dy ?? 0,
    };
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function renderCampus2DMapCanvas(
  width = DEFAULT_MAP_2D_WIDTH,
  height = DEFAULT_MAP_2D_HEIGHT
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const scale = getMap2DScale(width, height);
  const toPt = (wx: number, wz: number) => worldToMap2D(wx, wz, width, height);
  const toLen = (meters: number) => meters * scale;

  // 1. Background paper & outer surrounding fields
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural grid
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1;
  for (let wx = -60; wx <= 55; wx += 10) {
    const p1 = toPt(wx, -64);
    const p2 = toPt(wx, 65);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
  }
  for (let wz = -60; wz <= 65; wz += 10) {
    const p1 = toPt(-65, wz);
    const p2 = toPt(56, wz);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
  }

  // 2. Campus Main Lawn Polygon
  const poly = [
    toPt(-64, -62),
    toPt(54, -62),
    toPt(54, 62),
    toPt(-34, 62),
  ];
  ctx.beginPath();
  poly.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  ctx.fillStyle = '#DCFCE7';
  ctx.fill();
  ctx.strokeStyle = '#86EFAC';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Clip inner campus details to map frame
  const drawRoadRect = (
    cx: number,
    cz: number,
    wMeters: number,
    dMeters: number,
    rotRad = 0,
    fill = '#CBD5E1',
    stroke = '#94A3B8'
  ) => {
    const center = toPt(cx, cz);
    const rw = toLen(wMeters);
    const rh = toLen(dMeters);
    ctx.save();
    ctx.translate(center.x, center.y);
    ctx.rotate(-rotRad);
    ctx.fillStyle = fill;
    ctx.fillRect(-rw / 2, -rh / 2, rw, rh);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-rw / 2, -rh / 2, rw, rh);
    ctx.restore();
  };

  // 3. Large Pond (behind Building 4)
  {
    const p = toPt(22, -53);
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, toLen(15.5), toLen(7.8), 0, 0, Math.PI * 2);
    ctx.fillStyle = '#38BDF8';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#0284C7';
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(p.x - 10, p.y - 6, toLen(12), toLen(5.5), 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(186, 230, 253, 0.45)';
    ctx.fill();
    ctx.restore();
  }

  // 4. Concrete Roads Network (matching 3D scene exactly)
  const westRoadLen = Math.hypot(30, 128);
  const westRoadAngle = Math.atan2(30, 128);
  drawRoadRect(-5, 60.5, 134, 5.8, 0, '#E2E8F0', '#94A3B8');
  drawRoadRect(-54, -2, 4.4, westRoadLen, -westRoadAngle, '#E2E8F0', '#94A3B8');
  drawRoadRect(0, 12, 3.8, 92);
  drawRoadRect(-16.3, -0.3, 34.6, 3.2);
  drawRoadRect(-34.2, -7, 2.6, 5.2);
  drawRoadRect(-24.0, 35.0, 48.0, 3.0);
  drawRoadRect(-17, 14.5, 34, 2.4);
  drawRoadRect(-9.8, 12.6, 2.8, 3.6);
  drawRoadRect(-9.8, 1.9, 2.8, 3.2);
  drawRoadRect(-25.3, -2.1, 2.6, 3.6);
  drawRoadRect(-25.3, -11.4, 2.6, 2.6);
  drawRoadRect(-13.3, -13.0, 26.6, 2.4);
  drawRoadRect(-25.2, 42.0, 2.6, 14.2);
  drawRoadRect(-26.8, 47.2, 3.6, 3.8);
  drawRoadRect(-44.2, 40.5, 3.0, 11.4);
  drawRoadRect(-46.5, 39.5, 4.4, 3.2);
  drawRoadRect(-41.8, 41.0, 3.2, 3.0);
  drawRoadRect(-32.2, 12.5, 2.8, 46);
  drawRoadRect(-34.2, 7.5, 2.6, 5.2);
  drawRoadRect(-34.8, 29.8, 5.2, 2.4);
  drawRoadRect(-34.8, 12.2, 5.2, 2.4);
  drawRoadRect(-16.8, -18.0, 2.2, 10.0);
  drawRoadRect(8, 42, 14, 2.8);
  drawRoadRect(2.9, 7.0, 2.2, 5.2);
  drawRoadRect(6.8, -30.2, 13.6, 3.4);
  drawRoadRect(6.5, -28.2, 3.0, 1.6);
  drawRoadRect(7.5, -36.4, 3.8, 9.6);
  drawRoadRect(24.0, -27.2, 24.0, 4.0);
  drawRoadRect(37.6, -23.6, 3.2, 11.2);
  drawRoadRect(40.0, -20.0, 4.4, 3.0);
  drawRoadRect(24.0, -31.3, 22.0, 4.4);
  drawRoadRect(3.2, -0.5, 2.8, 2.4);

  // Spine Road Hedges (up to Building 2 with road gaps)
  const drawHedgeStrip = (hx: number, zMin: number, zMax: number) => {
    const p = toPt(hx, (zMin + zMax) * 0.5);
    const hw = toLen(0.62);
    const hh = toLen(zMax - zMin);
    ctx.fillStyle = '#15803D';
    ctx.fillRect(p.x - hw / 2, p.y - hh / 2, hw, hh);
  };
  [
    [36.8, 52.6],
    [16.0, 33.2],
    [1.6, 13.0],
    [-3.8, -2.1],
  ].forEach(([z1, z2]) => drawHedgeStrip(-2.25, z1, z2));
  [
    [43.7, 52.6],
    [9.9, 40.3],
    [1.0, 4.1],
    [-3.8, -2.0],
  ].forEach(([z1, z2]) => drawHedgeStrip(2.25, z1, z2));

  // Road center dashed markings on main spine & front road
  ctx.save();
  ctx.setLineDash([10, 10]);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2;
  const f1 = toPt(-64, 60.5);
  const f2 = toPt(56, 60.5);
  ctx.beginPath();
  ctx.moveTo(f1.x, f1.y);
  ctx.lineTo(f2.x, f2.y);
  ctx.stroke();
  const s1 = toPt(0, 56);
  const s2 = toPt(0, -33);
  ctx.beginPath();
  ctx.moveTo(s1.x, s1.y);
  ctx.lineTo(s2.x, s2.y);
  ctx.stroke();
  ctx.restore();

  // 5. Perimeter Fence Lines
  const drawLine = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    color: string,
    lw: number,
    dashed = false
  ) => {
    const p1 = toPt(x1, z1);
    const p2 = toPt(x2, z2);
    ctx.save();
    if (dashed) ctx.setLineDash([6, 4]);
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
    ctx.restore();
  };
  drawLine(-63, 54, -29.3, 54, '#EA580C', 3.5, true);
  drawLine(-20.7, 54, -4.6, 54, '#EA580C', 3.5, true);
  drawLine(4.6, 54, 54, 54, '#EA580C', 3.5, true);
  drawLine(54, 54, 54, -62, '#64748B', 4);
  drawLine(54, -62, -34, -62, '#64748B', 4);
  drawLine(-34, -62, -63, 54, '#64748B', 4);

  // 6. Sports Courts & Fields
  // Football Field
  {
    const c = toPt(25, 11);
    const w = toLen(23);
    const h = toLen(42);
    ctx.fillStyle = '#22C55E';
    ctx.fillRect(c.x - w / 2, c.y - h / 2, w, h);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.2;
    ctx.strokeRect(c.x - w / 2 + 4, c.y - h / 2 + 4, w - 8, h - 8);
    ctx.beginPath();
    ctx.moveTo(c.x - w / 2 + 4, c.y);
    ctx.lineTo(c.x + w / 2 - 4, c.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(c.x, c.y, toLen(4.2), 0, Math.PI * 2);
    ctx.stroke();
  }

  // Basketball Court
  {
    const c = toPt(-7, 44);
    const w = toLen(8.2);
    const h = toLen(11.2);
    ctx.fillStyle = '#FB923C';
    ctx.fillRect(c.x - w / 2, c.y - h / 2, w, h);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(c.x - w / 2 + 3, c.y - h / 2 + 3, w - 6, h - 6);
    ctx.beginPath();
    ctx.arc(c.x, c.y, toLen(1.4), 0, Math.PI * 2);
    ctx.stroke();
  }

  // Beach Volleyball Court + white benches
  {
    const c = toPt(-16.2, 44);
    const w = toLen(8.2);
    const h = toLen(11.2);
    ctx.fillStyle = '#FDE047';
    ctx.fillRect(c.x - w / 2, c.y - h / 2, w, h);
    ctx.strokeStyle = '#CA8A04';
    ctx.lineWidth = 2;
    ctx.strokeRect(c.x - w / 2, c.y - h / 2, w, h);
    ctx.beginPath();
    ctx.moveTo(c.x - w / 2, c.y);
    ctx.lineTo(c.x + w / 2, c.y);
    ctx.stroke();

    // 3 white tiled benches on North edge
    [-19.2, -16.2, -13.2].forEach((bx) => {
      const bp = toPt(bx, 37.55);
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1;
      ctx.fillRect(bp.x - toLen(1.1), bp.y - toLen(0.45), toLen(2.2), toLen(0.9));
      ctx.strokeRect(bp.x - toLen(1.1), bp.y - toLen(0.45), toLen(2.2), toLen(0.9));
    });
  }

  // Futsal Court + white benches
  {
    const c = toPt(-15.5, 27);
    const w = toLen(13.6);
    const h = toLen(9.2);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(c.x - w / 2, c.y - h / 2, w, h);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.strokeRect(c.x - w / 2 + 3, c.y - h / 2 + 3, w - 6, h - 6);
    ctx.beginPath();
    ctx.moveTo(c.x, c.y - h / 2 + 3);
    ctx.lineTo(c.x, c.y + h / 2 - 3);
    ctx.stroke();

    // 5 white tiled benches along South side
    [-21.2, -18.3, -15.4, -12.5, -9.6].forEach((bx) => {
      const bp = toPt(bx, 32.7);
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1;
      ctx.fillRect(bp.x - toLen(1.15), bp.y - toLen(0.45), toLen(2.3), toLen(0.9));
      ctx.strokeRect(bp.x - toLen(1.15), bp.y - toLen(0.45), toLen(2.3), toLen(0.9));
    });
  }

  // Petanque Court
  {
    const c = toPt(7.5, -0.5);
    const w = toLen(6.8);
    const h = toLen(6.0);
    ctx.fillStyle = '#EAB308';
    ctx.fillRect(c.x - w / 2, c.y - h / 2, w, h);
    ctx.strokeStyle = '#854D0E';
    ctx.lineWidth = 2;
    ctx.strokeRect(c.x - w / 2, c.y - h / 2, w, h);
  }

  // 7. Buildings & Architectural Footprints
  const drawBuildingBox = (
    wx: number,
    wz: number,
    wMeters: number,
    dMeters: number,
    roofHex: string,
    borderHex: string,
    rotRad = 0,
    ridgeAxis: 'x' | 'z' | 'none' = 'x'
  ) => {
    const c = toPt(wx, wz);
    const w = toLen(wMeters);
    const h = toLen(dMeters);
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(-rotRad);
    ctx.shadowColor = 'rgba(15, 23, 42, 0.18)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetX = 3;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = roofHex;
    drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 4);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = borderHex;
    ctx.stroke();

    if (ridgeAxis === 'x') {
      ctx.beginPath();
      ctx.moveTo(-w / 2 + 4, 0);
      ctx.lineTo(w / 2 - 4, 0);
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (ridgeAxis === 'z') {
      ctx.beginPath();
      ctx.moveTo(0, -h / 2 + 4);
      ctx.lineTo(0, h / 2 - 4);
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  };

  // Building 1 & Building 2
  drawBuildingBox(-17, 7, 25.4, 8.2, '#EF4444', '#991B1B', 0, 'x');
  drawBuildingBox(-17, -7, 25.4, 6.8, '#EA580C', '#9A3412', 0, 'x');
  // Building 4 (4-story)
  drawBuildingBox(24, -37, 21, 7.2, '#3B82F6', '#1E3A8A', 0, 'x');
  // Auditoriums 1 & 2
  drawBuildingBox(25, 42, 20, 10.6, '#10B981', '#065F46', 0, 'x');
  drawBuildingBox(25, -20, 21, 10.6, '#059669', '#064E3B', 0, 'x');
  // อาคารทับทิม (Multipurpose 1)
  drawBuildingBox(-34, 41, 12.8, 7.2, '#93C5FD', '#DC2626', 0, 'x');
  // Motorcycle Parking
  drawBuildingBox(-34, 47.2, 12.8, 3.6, '#94A3B8', '#334155', 0, 'none');
  // Multipurpose 2
  drawBuildingBox(-51.5, 38, 6.8, 12.8, '#818CF8', '#3730A3', 0, 'z');
  // Canteen
  drawBuildingBox(-37, 21, 7.2, 16.5, '#94A3B8', '#475569', 0, 'z');
  // Restrooms (all 4)
  drawBuildingBox(-37, 7.5, 5.2, 3.8, '#FACC15', '#854D0E', 0, 'z');
  drawBuildingBox(-37, -7, 5.2, 3.8, '#FACC15', '#854D0E', 0, 'z');
  drawBuildingBox(-44.2, 48.2, 4.8, 3.8, '#FACC15', '#854D0E', 0, 'x');
  drawBuildingBox(7.5, -42.5, 5.2, 3.8, '#FACC15', '#854D0E', 0, 'z');
  // Teacher Garage (West-facing)
  drawBuildingBox(6.5, 7, 5.4, 6.4, '#DC2626', '#7F1D1D', 0, 'z');
  // 2 Rest Salas (light-blue roof per Photo 1)
  drawBuildingBox(-24.8, 22.8, 2.8, 3.8, '#7DD3FC', '#0369A1', 0, 'z');
  drawBuildingBox(-24.8, 30.2, 2.8, 3.8, '#7DD3FC', '#0369A1', 0, 'z');
  // Buddha Pavilion & Spirit House
  drawBuildingBox(-4.8, 27, 3.0, 3.0, '#F59E0B', '#92400E', 0, 'none');
  drawBuildingBox(-4.8, 21, 2.2, 2.2, '#FBBF24', '#92400E', 0, 'none');
  // Water Tower
  {
    const c = toPt(6.5, -25);
    ctx.beginPath();
    ctx.arc(c.x, c.y, toLen(2.5), 0, Math.PI * 2);
    ctx.fillStyle = '#0EA5E9';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#0369A1';
    ctx.stroke();
  }
  // West 3 Teacher Houses (in straight line near Giant Rain Tree)
  const westLineRot = Math.PI * 0.41;
  drawBuildingBox(-16.8, -23.5, 5.8, 4.4, '#DC2626', '#7F1D1D', westLineRot, 'x');
  drawBuildingBox(-14.2, -31.2, 5.8, 4.4, '#2563EB', '#1E3A8A', westLineRot, 'x');
  drawBuildingBox(-10.6, -42.0, 14.0, 3.8, '#EA580C', '#9A3412', westLineRot, 'x');
  // East Teacher House (aligned with Auditorium 2)
  drawBuildingBox(43, -20, 6.2, 5.2, '#D97706', '#78350F', 0, 'x');
  // Entrance Gate & School Sign
  drawBuildingBox(0, 54, 11.5, 1.4, '#F97316', '#9A3412', 0, 'none');
  drawBuildingBox(-25, 54.8, 7.6, 1.5, '#F59E0B', '#92400E', 0, 'none');

  // Flagpole platform
  {
    const c = toPt(-15.5, 19);
    drawBuildingBox(-15.5, 19, 8.8, 3.8, '#E2E8F0', '#475569', 0, 'none');
    ctx.beginPath();
    ctx.arc(c.x, c.y, toLen(1.0), 0, Math.PI * 2);
    ctx.fillStyle = '#EF4444';
    ctx.fill();
    ctx.strokeStyle = '#1E3A8A';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // 8. Giant Rain Tree & Campus Trees
  const drawTree = (wx: number, wz: number, rMeters: number, color = '#16A34A') => {
    const c = toPt(wx, wz);
    ctx.beginPath();
    ctx.arc(c.x, c.y, toLen(rMeters), 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = '#14532D';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  };

  drawTree(-8.5, -20, 4.3, '#15803D'); // Giant Rain Tree
  const treeCoords: Array<[number, number]> = [
    [-2.8, 48], [-2.8, 41], [-20.6, 48], [-20.6, 37.0],
    [-4.2, 37.2], [-20.6, 42.5], [-11.6, 48.2], [-11.6, 38.2],
    [3.25, 2.2], [-4.5, 11.2], [-29.0, 11.2], [-41.8, 12],
    [-44.0, 26], [-28.5, -18], [5.5, 48], [13.5, 36],
    [13.5, 48], [38.0, 46], [42.0, 28], [43.0, 8],
    [43.0, -4], [48.5, -14], [49.0, -29], [44.0, -40],
    [42.0, -52], [32.0, -59], [16.0, -59], [4.0, -52],
    [-4.0, -44], [-22.0, -52], [-42.0, -28], [-55.0, 18],
  ];
  treeCoords.forEach(([tx, tz]) => drawTree(tx, tz, 1.35, '#22C55E'));

  // 9. Building & Location Thai Labels
  const labels = getCampus2DMapLabels();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 15px "Kanit", "Sarabun", system-ui, sans-serif';

  labels.forEach((item) => {
    const p = toPt(item.worldX, item.worldZ);
    const lx = p.x + (item.offsetX ?? 0);
    const ly = p.y + (item.offsetY ?? 0);
    const textW = ctx.measureText(item.label).width;
    const pillW = textW + 16;
    const pillH = 24;

    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    drawRoundedRect(ctx, lx - pillW / 2, ly - pillH / 2, pillW, pillH, 6);
    ctx.fill();
    ctx.strokeStyle = item.accentColor;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    ctx.fillText(item.label, lx, ly + 0.5);
  });

  // 9b. Cardinal Direction Indicators (4 ทิศ) around Campus Perimeter
  const drawDirPill = (x: number, y: number, text: string) => {
    ctx.font = 'bold 20px "Kanit", "Sarabun", system-ui, sans-serif';
    const tw = ctx.measureText(text).width;
    const pw = tw + 26;
    const ph = 34;
    ctx.fillStyle = '#0F172A';
    drawRoundedRect(ctx, x - pw / 2, y - ph / 2, pw, ph, 10);
    ctx.fill();
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#FEF08A';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 1);
  };
  drawDirPill(width / 2, 146, '▲ ทิศเหนือ (N)');
  drawDirPill(width / 2, height - 134, '▼ ทิศใต้ (S)');
  drawDirPill(width - 135, height / 2, 'ทิศตะวันออก (E) ▶');
  drawDirPill(135, height / 2, '◀ ทิศตะวันตก (W)');

  // 10. Top Title Banner & Compass Rose
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, width, 118);
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(0, 114, width, 5);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 40px "Kanit", "Sarabun", system-ui, sans-serif';
  ctx.fillText('แผนที่ผังบริเวณโรงเรียนโคกสะอาดวิทยาคม (2 มิติ)', 54, 52);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '500 22px "Kanit", "Sarabun", system-ui, sans-serif';
  ctx.fillText('อำเภอโนนคูณ จังหวัดศรีสะเกษ · แผนผังอาคารสถานที่ สนามกีฬา ถนน และจุดสำคัญทั้งหมด', 54, 90);

  // North Compass Rose (top-right)
  {
    const cx = width - 85;
    const cy = 60;
    ctx.beginPath();
    ctx.arc(cx, cy, 40, 0, Math.PI * 2);
    ctx.fillStyle = '#1E293B';
    ctx.fill();
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx, cy - 26);
    ctx.lineTo(cx - 10, cy + 6);
    ctx.lineTo(cx, cy);
    ctx.closePath();
    ctx.fillStyle = '#EF4444';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(cx, cy - 26);
    ctx.lineTo(cx + 10, cy + 6);
    ctx.lineTo(cx, cy);
    ctx.closePath();
    ctx.fillStyle = '#F8FAFC';
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#FDE047';
    ctx.font = 'bold 18px "Kanit", system-ui, sans-serif';
    ctx.fillText('เหนือ (N)', cx, cy + 25);
  }

  // 11. Bottom Legend Strip
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, height - 110, width, 110);
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, height - 110);
  ctx.lineTo(width, height - 110);
  ctx.stroke();

  const legendItems = [
    { color: '#EF4444', label: 'อาคารเรียน (1, 2, 4)' },
    { color: '#93C5FD', label: 'อาคารทับทิม / อเนกประสงค์' },
    { color: '#10B981', label: 'หอประชุม (1, 2)' },
    { color: '#FACC15', label: 'ห้องน้ำ (4 หลัง)' },
    { color: '#22C55E', label: 'สนามกีฬา' },
    { color: '#38BDF8', label: 'สระน้ำขนาดใหญ่' },
    { color: '#CBD5E1', label: 'ถนนคอนกรีตภายใน' },
    { color: '#D97706', label: 'บ้านพักครู' },
  ];

  ctx.textAlign = 'left';
  ctx.font = '600 20px "Kanit", "Sarabun", system-ui, sans-serif';
  let lx = 54;
  const ly = height - 55;
  legendItems.forEach((item) => {
    ctx.fillStyle = item.color;
    drawRoundedRect(ctx, lx, ly - 14, 28, 28, 6);
    ctx.fill();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    ctx.fillText(item.label, lx + 38, ly + 1);
    lx += ctx.measureText(item.label).width + 78;
  });

  return canvas;
}

export function renderCampus2DMapDataUrl(): string {
  return renderCampus2DMapCanvas().toDataURL('image/png');
}
