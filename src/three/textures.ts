import * as THREE from 'three';

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeColorTex(
  canvas: HTMLCanvasElement,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

export interface CampusTextures {
  schoolSignMain: THREE.CanvasTexture;
  gateWallSign: THREE.CanvasTexture;
  philosophySign: THREE.CanvasTexture;
  mottoSign: THREE.CanvasTexture;
  thaiFlag: THREE.CanvasTexture;
  footballPitch: THREE.CanvasTexture;
  futsalCourt: THREE.CanvasTexture;
  basketballCourt: THREE.CanvasTexture;
  beachVolleyballCourt: THREE.CanvasTexture;
  petanqueCourt: THREE.CanvasTexture;
  roadConcrete: THREE.CanvasTexture;
  wireMeshFence: THREE.CanvasTexture;
  roofCorrugatedBump: THREE.CanvasTexture;
  radialGlow: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  tubtimSign: THREE.CanvasTexture;
  benchCeramicTile: THREE.CanvasTexture;
  buddhaMural: THREE.CanvasTexture;
  polishedConcrete: THREE.CanvasTexture;
  curbYellowWhite: THREE.CanvasTexture;
  dispose: () => void;
}

export function createCampusTextures(maxAniso: number): CampusTextures {
  // 1. Main School Signboard ("โรงเรียนโคกสะอาดวิทยาคม")
  const [signC, signCtx] = createCanvas(1024, 384);
  signCtx.fillStyle = '#1C1917';
  signCtx.fillRect(0, 0, 1024, 384);
  signCtx.strokeStyle = '#D97706';
  signCtx.lineWidth = 10;
  signCtx.strokeRect(14, 14, 996, 356);
  signCtx.fillStyle = '#F59E0B';
  signCtx.beginPath();
  signCtx.arc(512, 62, 26, 0, Math.PI * 2);
  signCtx.fill();
  signCtx.fillStyle = '#FBBF24';
  signCtx.textAlign = 'center';
  signCtx.font = 'bold 72px "Prompt", "Noto Sans Thai", sans-serif';
  signCtx.fillText('โรงเรียนโคกสะอาดวิทยาคม', 512, 178);
  signCtx.fillStyle = '#FDE68A';
  signCtx.font = '600 38px "Noto Sans Thai", sans-serif';
  signCtx.fillText('อำเภอโนนคูณ จังหวัดศรีสะเกษ', 512, 248);
  signCtx.font = '500 28px "Noto Sans Thai", sans-serif';
  signCtx.fillText('สังกัดองค์การบริหารส่วนจังหวัดศรีสะเกษ', 512, 306);
  const schoolSignMain = finalizeColorTex(signC, maxAniso);

  // 2. Gate Wall Sign ("โรงเรียนโคกสะอาดวิทยาคม")
  const [gateC, gateCtx] = createCanvas(1024, 256);
  gateCtx.fillStyle = '#FEF3C7';
  gateCtx.fillRect(0, 0, 1024, 256);
  gateCtx.fillStyle = '#EA580C';
  gateCtx.fillRect(0, 0, 1024, 26);
  gateCtx.fillStyle = '#1E293B';
  gateCtx.textAlign = 'center';
  gateCtx.font = 'bold 66px "Prompt", "Noto Sans Thai", sans-serif';
  gateCtx.fillText('โรงเรียนโคกสะอาดวิทยาคม', 512, 158);
  const gateWallSign = finalizeColorTex(gateC, maxAniso);

  // 3. Side plaque boards ("ปรัชญา" & "คำขวัญ")
  const makePlaque = (heading: string, sub: string) => {
    const [c, ctx] = createCanvas(256, 256);
    ctx.fillStyle = '#1C1917';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, 236, 236);
    ctx.fillStyle = '#FBBF24';
    ctx.textAlign = 'center';
    ctx.font = 'bold 42px "Prompt", "Noto Sans Thai", sans-serif';
    ctx.fillText(heading, 128, 105);
    ctx.fillStyle = '#FDE68A';
    ctx.font = '500 24px "Noto Sans Thai", sans-serif';
    ctx.fillText(sub, 128, 165);
    return finalizeColorTex(c, maxAniso);
  };
  const philosophySign = makePlaque('ปรัชญา', 'สุวิชาโน ภวํ โหติ');
  const mottoSign = makePlaque('คำขวัญ', 'ตรงเวลา สามัคคี มีวินัย');

  // 4. Thai National Flag
  const [flagC, flagCtx] = createCanvas(256, 160);
  const stripes: Array<[number, number, string]> = [
    [0, 27, '#DC2626'],
    [27, 27, '#F8FAFC'],
    [54, 52, '#1D4ED8'],
    [106, 27, '#F8FAFC'],
    [133, 27, '#DC2626'],
  ];
  for (const [y, h, color] of stripes) {
    flagCtx.fillStyle = color;
    flagCtx.fillRect(0, y, 256, h);
  }
  const thaiFlag = finalizeColorTex(flagC, maxAniso);

  // 5. Football Field Grass Pitch
  const [fbC, fbCtx] = createCanvas(512, 1024);
  for (let i = 0; i < 16; i++) {
    fbCtx.fillStyle = i % 2 === 0 ? '#34A853' : '#2E964A';
    fbCtx.fillRect(0, (i * 1024) / 16, 512, 1024 / 16 + 1);
  }
  fbCtx.strokeStyle = 'rgba(255,255,255,0.92)';
  fbCtx.lineWidth = 6;
  fbCtx.strokeRect(24, 24, 464, 976);
  fbCtx.beginPath();
  fbCtx.moveTo(24, 512);
  fbCtx.lineTo(488, 512);
  fbCtx.stroke();
  fbCtx.beginPath();
  fbCtx.arc(256, 512, 70, 0, Math.PI * 2);
  fbCtx.stroke();
  fbCtx.strokeRect(136, 24, 240, 120);
  fbCtx.strokeRect(136, 880, 240, 120);
  fbCtx.strokeRect(196, 24, 120, 50);
  fbCtx.strokeRect(196, 950, 120, 50);
  const footballPitch = finalizeColorTex(fbC, maxAniso);

  // 6. Futsal Concrete Court
  const [fsC, fsCtx] = createCanvas(512, 384);
  fsCtx.fillStyle = '#0EA5E9';
  fsCtx.fillRect(0, 0, 512, 384);
  fsCtx.strokeStyle = '#E2E8F0';
  fsCtx.lineWidth = 28;
  fsCtx.strokeRect(14, 14, 484, 356);
  fsCtx.strokeStyle = '#FFFFFF';
  fsCtx.lineWidth = 5;
  fsCtx.strokeRect(42, 42, 428, 300);
  fsCtx.beginPath();
  fsCtx.moveTo(256, 42);
  fsCtx.lineTo(256, 342);
  fsCtx.stroke();
  fsCtx.beginPath();
  fsCtx.arc(256, 192, 44, 0, Math.PI * 2);
  fsCtx.stroke();
  fsCtx.beginPath();
  fsCtx.arc(42, 192, 64, -Math.PI / 2, Math.PI / 2);
  fsCtx.stroke();
  fsCtx.beginPath();
  fsCtx.arc(470, 192, 64, Math.PI / 2, (Math.PI * 3) / 2);
  fsCtx.stroke();
  const futsalCourt = finalizeColorTex(fsC, maxAniso);

  // 7. Basketball Court (oriented North-South)
  const [bbC, bbCtx] = createCanvas(384, 512);
  bbCtx.fillStyle = '#EA580C';
  bbCtx.fillRect(0, 0, 384, 512);
  bbCtx.strokeStyle = '#CBD5E1';
  bbCtx.lineWidth = 22;
  bbCtx.strokeRect(11, 11, 362, 490);
  // Blue painted keys & center circle
  bbCtx.fillStyle = '#0284C7';
  bbCtx.fillRect(126, 26, 132, 92);
  bbCtx.fillRect(126, 394, 132, 92);
  bbCtx.beginPath();
  bbCtx.arc(192, 256, 46, 0, Math.PI * 2);
  bbCtx.fill();
  bbCtx.strokeStyle = '#FFFFFF';
  bbCtx.lineWidth = 5;
  bbCtx.strokeRect(26, 26, 332, 460);
  bbCtx.beginPath();
  bbCtx.moveTo(26, 256);
  bbCtx.lineTo(358, 256);
  bbCtx.stroke();
  bbCtx.beginPath();
  bbCtx.arc(192, 256, 46, 0, Math.PI * 2);
  bbCtx.stroke();
  bbCtx.strokeRect(126, 26, 132, 92);
  bbCtx.strokeRect(126, 394, 132, 92);
  // 3-point arcs
  bbCtx.beginPath();
  bbCtx.arc(192, 54, 126, 0.12 * Math.PI, 0.88 * Math.PI);
  bbCtx.stroke();
  bbCtx.beginPath();
  bbCtx.arc(192, 458, 126, 1.12 * Math.PI, 1.88 * Math.PI);
  bbCtx.stroke();
  const basketballCourt = finalizeColorTex(bbC, maxAniso);

  // 8. Beach Volleyball Sand Court
  const [vbC, vbCtx] = createCanvas(384, 512);
  vbCtx.fillStyle = '#F3D28B';
  vbCtx.fillRect(0, 0, 384, 512);
  for (let i = 0; i < 2600; i++) {
    const sx = (i * 67) % 384;
    const sy = (i * 113) % 512;
    vbCtx.fillStyle = i % 3 === 0 ? '#E5BC68' : '#FAE2A8';
    vbCtx.fillRect(sx, sy, 3, 3);
  }
  vbCtx.strokeStyle = '#FFFFFF';
  vbCtx.lineWidth = 7;
  vbCtx.strokeRect(42, 46, 300, 420);
  vbCtx.beginPath();
  vbCtx.moveTo(42, 256);
  vbCtx.lineTo(342, 256);
  vbCtx.stroke();
  const beachVolleyballCourt = finalizeColorTex(vbC, maxAniso);

  // 9. Petanque Gravel Court
  const [ptC, ptCtx] = createCanvas(512, 512);
  ptCtx.fillStyle = '#D6C4A3';
  ptCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2200; i++) {
    const gx = (i * 73) % 512;
    const gy = (i * 137) % 512;
    ptCtx.fillStyle = i % 3 === 0 ? '#BCA782' : '#E5D7BD';
    ptCtx.fillRect(gx, gy, 3, 3);
  }
  ptCtx.strokeStyle = '#F8FAFC';
  ptCtx.lineWidth = 5;
  for (let lane = 1; lane < 4; lane++) {
    const x = (512 / 4) * lane;
    ptCtx.beginPath();
    ptCtx.moveTo(x, 24);
    ptCtx.lineTo(x, 488);
    ptCtx.stroke();
  }
  const petanqueCourt = finalizeColorTex(ptC, maxAniso);

  // 10. Concrete Road Grain
  const [rdC, rdCtx] = createCanvas(256, 256);
  rdCtx.fillStyle = '#CBD5E1';
  rdCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1400; i++) {
    const rx = (i * 53) % 256;
    const ry = (i * 97) % 256;
    rdCtx.fillStyle = i % 2 === 0 ? '#B8C4D4' : '#DCE4EE';
    rdCtx.fillRect(rx, ry, 2, 2);
  }
  rdCtx.strokeStyle = 'rgba(100,116,139,0.22)';
  rdCtx.lineWidth = 2;
  rdCtx.beginPath();
  rdCtx.moveTo(0, 128);
  rdCtx.lineTo(256, 128);
  rdCtx.stroke();
  const roadConcrete = finalizeColorTex(rdC, maxAniso, 6, 6);

  // 11. Wire Mesh Fence Texture (transparent grid cutouts)
  const [wmC, wmCtx] = createCanvas(128, 128);
  wmCtx.clearRect(0, 0, 128, 128);
  wmCtx.strokeStyle = '#CBD5E1';
  wmCtx.lineWidth = 6;
  // Horizontal top/bottom frame bars
  wmCtx.fillStyle = '#94A3B8';
  wmCtx.fillRect(0, 0, 128, 8);
  wmCtx.fillRect(0, 120, 128, 8);
  for (let i = -128; i <= 256; i += 24) {
    wmCtx.beginPath();
    wmCtx.moveTo(i, 0);
    wmCtx.lineTo(i + 128, 128);
    wmCtx.stroke();
    wmCtx.beginPath();
    wmCtx.moveTo(i + 128, 0);
    wmCtx.lineTo(i, 128);
    wmCtx.stroke();
  }
  const wireMeshFence = finalizeColorTex(wmC, maxAniso, 3, 1);

  // 12. Corrugated Roof Bump Map
  const [rfC, rfCtx] = createCanvas(256, 256);
  for (let x = 0; x < 256; x++) {
    const val = Math.round(128 + Math.sin((x / 256) * Math.PI * 32) * 95);
    rfCtx.fillStyle = `rgb(${val},${val},${val})`;
    rfCtx.fillRect(x, 0, 1, 256);
  }
  const roofCorrugatedBump = new THREE.CanvasTexture(rfC);
  roofCorrugatedBump.wrapS = THREE.RepeatWrapping;
  roofCorrugatedBump.wrapT = THREE.RepeatWrapping;
  roofCorrugatedBump.repeat.set(4, 2);
  roofCorrugatedBump.anisotropy = maxAniso;
  roofCorrugatedBump.needsUpdate = true;

  // 13. Radial Night Light Pool
  const [glC, glCtx] = createCanvas(256, 256);
  const glGrad = glCtx.createRadialGradient(128, 128, 4, 128, 128, 126);
  glGrad.addColorStop(0, 'rgba(255, 224, 140, 0.95)');
  glGrad.addColorStop(0.45, 'rgba(255, 200, 95, 0.45)');
  glGrad.addColorStop(1, 'rgba(255, 180, 60, 0)');
  glCtx.fillStyle = glGrad;
  glCtx.fillRect(0, 0, 256, 256);
  const radialGlow = finalizeColorTex(glC, maxAniso);

  // 14. Soft Radial Contact Shadow
  const [csC, csCtx] = createCanvas(128, 128);
  const csGrad = csCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
  csGrad.addColorStop(0, 'rgba(15, 23, 42, 0.45)');
  csGrad.addColorStop(0.6, 'rgba(15, 23, 42, 0.18)');
  csGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  csCtx.fillStyle = csGrad;
  csCtx.fillRect(0, 0, 128, 128);
  const contactShadow = finalizeColorTex(csC, maxAniso);

  // 15. Tubtim Building Nameplate Sign ("อาคารทับทิม")
  const [tbC, tbCtx] = createCanvas(512, 224);
  tbCtx.fillStyle = '#E11D48';
  tbCtx.fillRect(0, 0, 512, 224);
  tbCtx.strokeStyle = '#FFFFFF';
  tbCtx.lineWidth = 10;
  tbCtx.strokeRect(10, 10, 492, 204);
  tbCtx.fillStyle = '#FFFFFF';
  tbCtx.textAlign = 'center';
  tbCtx.font = 'bold 72px "Prompt", "Noto Sans Thai", sans-serif';
  tbCtx.fillText('อาคารทับทิม', 256, 118);
  tbCtx.font = '600 30px "Noto Sans Thai", sans-serif';
  tbCtx.fillText('Tubtim Building', 256, 174);
  const tubtimSign = finalizeColorTex(tbC, maxAniso);

  // 16. White Ceramic Tile Grid for Concrete Benches (Photo 2)
  const [btC, btCtx] = createCanvas(256, 128);
  btCtx.fillStyle = '#F8FAFC';
  btCtx.fillRect(0, 0, 256, 128);
  btCtx.strokeStyle = '#CBD5E1';
  btCtx.lineWidth = 3;
  for (let tx = 0; tx <= 256; tx += 32) {
    btCtx.beginPath();
    btCtx.moveTo(tx, 0);
    btCtx.lineTo(tx, 128);
    btCtx.stroke();
  }
  for (let ty = 0; ty <= 128; ty += 32) {
    btCtx.beginPath();
    btCtx.moveTo(0, ty);
    btCtx.lineTo(256, ty);
    btCtx.stroke();
  }
  const benchCeramicTile = finalizeColorTex(btC, maxAniso, 2, 1);

  // 17. Painted Bodhi-Tree Backdrop Mural inside Buddha Pavilion (matching Photos 1 & 2)
  const [bmC, bmCtx] = createCanvas(512, 384);
  const bmGrad = bmCtx.createLinearGradient(0, 0, 0, 384);
  bmGrad.addColorStop(0, '#E0F2FE');
  bmGrad.addColorStop(0.55, '#FEF3C7');
  bmGrad.addColorStop(1, '#FDE68A');
  bmCtx.fillStyle = bmGrad;
  bmCtx.fillRect(0, 0, 512, 384);
  // Soft radiant golden halo behind Buddha
  const haloGrad = bmCtx.createRadialGradient(256, 175, 18, 256, 175, 150);
  haloGrad.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
  haloGrad.addColorStop(0.6, 'rgba(253, 224, 71, 0.35)');
  haloGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
  bmCtx.fillStyle = haloGrad;
  bmCtx.beginPath();
  bmCtx.arc(256, 175, 150, 0, Math.PI * 2);
  bmCtx.fill();
  // Painted Bodhi tree trunk & spreading leafy branches
  bmCtx.fillStyle = '#78350F';
  bmCtx.fillRect(236, 150, 40, 234);
  bmCtx.lineWidth = 14;
  bmCtx.strokeStyle = '#78350F';
  [
    [256, 175, 120, 95],
    [256, 175, 392, 95],
    [256, 140, 195, 55],
    [256, 140, 315, 55],
  ].forEach(([x1, y1, x2, y2]) => {
    bmCtx.beginPath();
    bmCtx.moveTo(x1, y1);
    bmCtx.lineTo(x2, y2);
    bmCtx.stroke();
  });
  const leafClumps: Array<[number, number, number, string]> = [
    [135, 95, 78, '#166534'],
    [377, 95, 78, '#166534'],
    [256, 65, 92, '#15803D'],
    [185, 120, 62, '#22C55E'],
    [325, 120, 62, '#22C55E'],
    [256, 100, 68, '#16A34A'],
  ];
  leafClumps.forEach(([cx, cy, r, col]) => {
    bmCtx.fillStyle = col;
    bmCtx.beginPath();
    bmCtx.arc(cx, cy, r, 0, Math.PI * 2);
    bmCtx.fill();
  });
  const buddhaMural = finalizeColorTex(bmC, maxAniso);

  // 18. Polished Concrete Floor Screed (พื้นขัดมันสำหรับหอประชุม)
  const [pcC, pcCtx] = createCanvas(256, 256);
  pcCtx.fillStyle = '#94A3B8';
  pcCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    const x = (i * 71) % 256;
    const y = (i * 113) % 256;
    pcCtx.fillStyle = i % 3 === 0 ? 'rgba(226,232,240,0.28)' : 'rgba(71,85,105,0.2)';
    pcCtx.fillRect(x, y, 4, 3);
  }
  pcCtx.strokeStyle = 'rgba(51,65,85,0.35)';
  pcCtx.lineWidth = 3;
  pcCtx.strokeRect(0, 0, 256, 256);
  pcCtx.beginPath();
  pcCtx.moveTo(128, 0);
  pcCtx.lineTo(128, 256);
  pcCtx.moveTo(0, 128);
  pcCtx.lineTo(256, 128);
  pcCtx.stroke();
  const polishedConcrete = finalizeColorTex(pcC, maxAniso, 6, 4);

  // 19. Alternating Yellow-White Roadside Curb Texture (ขอบทางสีเหลือง-ขาว ตามรูปที่ 1)
  const [cbC, cbCtx] = createCanvas(256, 64);
  for (let i = 0; i < 4; i++) {
    cbCtx.fillStyle = i % 2 === 0 ? '#EAB308' : '#F8FAFC';
    cbCtx.fillRect(i * 64, 0, 64, 64);
  }
  const curbYellowWhite = finalizeColorTex(cbC, maxAniso, 6, 1);

  const all = [
    schoolSignMain,
    gateWallSign,
    philosophySign,
    mottoSign,
    thaiFlag,
    footballPitch,
    futsalCourt,
    basketballCourt,
    beachVolleyballCourt,
    petanqueCourt,
    roadConcrete,
    wireMeshFence,
    roofCorrugatedBump,
    radialGlow,
    contactShadow,
    tubtimSign,
    benchCeramicTile,
    buddhaMural,
    polishedConcrete,
    curbYellowWhite,
  ];

  return {
    schoolSignMain,
    gateWallSign,
    philosophySign,
    mottoSign,
    thaiFlag,
    footballPitch,
    futsalCourt,
    basketballCourt,
    beachVolleyballCourt,
    petanqueCourt,
    roadConcrete,
    wireMeshFence,
    roofCorrugatedBump,
    radialGlow,
    contactShadow,
    tubtimSign,
    benchCeramicTile,
    buddhaMural,
    polishedConcrete,
    curbYellowWhite,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
