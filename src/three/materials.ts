import * as THREE from 'three';
import type { CampusTextures } from './textures';

export interface CampusMaterials {
  groundGrass: THREE.MeshStandardMaterial;
  groundOuter: THREE.MeshStandardMaterial;
  roadConcrete: THREE.MeshStandardMaterial;
  plazaTile: THREE.MeshStandardMaterial;
  wallCream: THREE.MeshStandardMaterial;
  wallWarmWhite: THREE.MeshStandardMaterial;
  wallYellowSoft: THREE.MeshStandardMaterial;
  wallBlueAccent: THREE.MeshStandardMaterial;
  trimTerracotta: THREE.MeshStandardMaterial;
  roofGrey: THREE.MeshStandardMaterial;
  roofDarkGrey: THREE.MeshStandardMaterial;
  roofBlue: THREE.MeshStandardMaterial;
  roofRedTile: THREE.MeshStandardMaterial;
  roofDomeSilver: THREE.MeshStandardMaterial;
  roofGold: THREE.MeshStandardMaterial;
  goldStatue: THREE.MeshStandardMaterial;
  steelDark: THREE.MeshStandardMaterial;
  whiteMetal: THREE.MeshStandardMaterial;
  woodWarm: THREE.MeshStandardMaterial;
  trunkBark: THREE.MeshStandardMaterial;
  canopyLeaf: THREE.MeshStandardMaterial;
  pondWater: THREE.MeshStandardMaterial;
  pondBank: THREE.MeshStandardMaterial;
  wireMeshFence: THREE.MeshStandardMaterial;
  windowOpaque: THREE.MeshStandardMaterial;
  windowClear: THREE.MeshStandardMaterial;
  tankConcrete: THREE.MeshStandardMaterial;
  marbleLight: THREE.MeshStandardMaterial;
  medicalRed: THREE.MeshStandardMaterial;
  windowGlow: THREE.MeshStandardMaterial;
  porchGlow: THREE.MeshStandardMaterial;
  lampBulb: THREE.MeshStandardMaterial;
  lampPool: THREE.MeshBasicMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  roofLightBlue: THREE.MeshStandardMaterial;
  wallLightBlueWainscot: THREE.MeshStandardMaterial;
  benchCeramicTop: THREE.MeshStandardMaterial;
  benchBaseMint: THREE.MeshStandardMaterial;
  chalkboardGreen: THREE.MeshStandardMaterial;
  balusterTeal: THREE.MeshStandardMaterial;
  balusterBrown: THREE.MeshStandardMaterial;
  roofCobaltBlue: THREE.MeshStandardMaterial;
  buddhaMural: THREE.MeshStandardMaterial;
  polishedConcrete: THREE.MeshStandardMaterial;
  curbYellowWhite: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function createCampusMaterials(tex: CampusTextures): CampusMaterials {
  const created: THREE.Material[] = [];
  const reg = <T extends THREE.Material>(m: T): T => {
    created.push(m);
    return m;
  };

  const groundGrass = reg(
    new THREE.MeshStandardMaterial({
      color: 0x76c065,
      roughness: 0.92,
      metalness: 0.0,
    })
  );

  const groundOuter = reg(
    new THREE.MeshStandardMaterial({
      color: 0xb7c986,
      roughness: 0.95,
      metalness: 0.0,
    })
  );

  const roadConcrete = reg(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tex.roadConcrete,
      roughness: 0.85,
      metalness: 0.02,
    })
  );

  const plazaTile = reg(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.78,
      metalness: 0.04,
    })
  );

  const wallCream = reg(
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      roughness: 0.82,
      metalness: 0.02,
    })
  );

  const wallWarmWhite = reg(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.78,
      metalness: 0.03,
    })
  );

  const wallYellowSoft = reg(
    new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      roughness: 0.8,
      metalness: 0.02,
    })
  );

  const wallBlueAccent = reg(
    new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      roughness: 0.65,
      metalness: 0.08,
    })
  );

  const trimTerracotta = reg(
    new THREE.MeshStandardMaterial({
      color: 0xea580c,
      roughness: 0.68,
      metalness: 0.05,
    })
  );

  const roofGrey = reg(
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      bumpMap: tex.roofCorrugatedBump,
      bumpScale: 0.08,
      roughness: 0.45,
      metalness: 0.25,
    })
  );

  const roofDarkGrey = reg(
    new THREE.MeshStandardMaterial({
      color: 0x64748b,
      bumpMap: tex.roofCorrugatedBump,
      bumpScale: 0.08,
      roughness: 0.5,
      metalness: 0.2,
    })
  );

  const roofBlue = reg(
    new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      bumpMap: tex.roofCorrugatedBump,
      bumpScale: 0.06,
      roughness: 0.42,
      metalness: 0.22,
    })
  );

  const roofRedTile = reg(
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      bumpMap: tex.roofCorrugatedBump,
      bumpScale: 0.06,
      roughness: 0.48,
      metalness: 0.15,
    })
  );

  const roofDomeSilver = reg(
    new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      bumpMap: tex.roofCorrugatedBump,
      bumpScale: 0.05,
      roughness: 0.32,
      metalness: 0.55,
    })
  );

  const roofGold = reg(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.35,
      metalness: 0.45,
    })
  );

  const goldStatue = reg(
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.24,
      metalness: 0.82,
    })
  );

  const steelDark = reg(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.38,
      metalness: 0.65,
    })
  );

  const whiteMetal = reg(
    new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.32,
      metalness: 0.4,
    })
  );

  const woodWarm = reg(
    new THREE.MeshStandardMaterial({
      color: 0x92400e,
      roughness: 0.78,
      metalness: 0.05,
    })
  );

  const trunkBark = reg(
    new THREE.MeshStandardMaterial({
      color: 0x78553a,
      roughness: 0.92,
      metalness: 0.0,
    })
  );

  const canopyLeaf = reg(
    new THREE.MeshStandardMaterial({
      color: 0xffffff, // tinted per-instance via setColorAt
      roughness: 0.85,
      metalness: 0.0,
      flatShading: true,
    })
  );

  const pondWater = reg(
    new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      roughness: 0.14,
      metalness: 0.25,
    })
  );

  const pondBank = reg(
    new THREE.MeshStandardMaterial({
      color: 0xc2b280,
      roughness: 0.9,
      metalness: 0.0,
    })
  );

  const wireMeshFence = reg(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tex.wireMeshFence,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      roughness: 0.45,
      metalness: 0.55,
    })
  );

  const windowOpaque = reg(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.14,
      metalness: 0.55,
    })
  );

  const windowClear = reg(
    new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      roughness: 0.12,
      metalness: 0.2,
    })
  );

  const tankConcrete = reg(
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.9,
      metalness: 0.05,
    })
  );

  const marbleLight = reg(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.25,
      metalness: 0.1,
    })
  );

  const medicalRed = reg(
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.4,
      metalness: 0.1,
    })
  );

  // Night-responsive emissive materials
  const windowGlow = reg(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0xffcf6e,
      emissiveIntensity: 0,
      roughness: 0.18,
      metalness: 0.35,
    })
  );

  const porchGlow = reg(
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xffd27d,
      emissiveIntensity: 0,
      roughness: 0.3,
      metalness: 0.1,
    })
  );

  const lampBulb = reg(
    new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: 0xffd166,
      emissiveIntensity: 0,
      roughness: 0.2,
      metalness: 0.1,
    })
  );

  const lampPool = reg(
    new THREE.MeshBasicMaterial({
      map: tex.radialGlow,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );

  const contactShadow = reg(
    new THREE.MeshBasicMaterial({
      map: tex.contactShadow,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    })
  );

  const roofLightBlue = reg(
    new THREE.MeshStandardMaterial({
      color: 0x93c5fd,
      bumpMap: tex.roofCorrugatedBump,
      bumpScale: 0.07,
      roughness: 0.4,
      metalness: 0.25,
    })
  );

  const wallLightBlueWainscot = reg(
    new THREE.MeshStandardMaterial({
      color: 0xcfe8f7,
      roughness: 0.82,
      metalness: 0.02,
    })
  );

  const benchCeramicTop = reg(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tex.benchCeramicTile,
      roughness: 0.35,
      metalness: 0.05,
    })
  );

  const benchBaseMint = reg(
    new THREE.MeshStandardMaterial({
      color: 0xd1fae5,
      roughness: 0.72,
      metalness: 0.02,
    })
  );

  const chalkboardGreen = reg(
    new THREE.MeshStandardMaterial({
      color: 0x14532d,
      roughness: 0.75,
      metalness: 0.02,
    })
  );

  const balusterTeal = reg(
    new THREE.MeshStandardMaterial({
      color: 0x99d5cf,
      roughness: 0.45,
      metalness: 0.05,
    })
  );

  const balusterBrown = reg(
    new THREE.MeshStandardMaterial({
      color: 0x8d6e63,
      roughness: 0.72,
      metalness: 0.03,
    })
  );

  const roofCobaltBlue = reg(
    new THREE.MeshStandardMaterial({
      color: 0x1d4ed8,
      roughness: 0.48,
      metalness: 0.12,
    })
  );

  const buddhaMural = reg(
    new THREE.MeshStandardMaterial({
      map: tex.buddhaMural,
      roughness: 0.78,
      metalness: 0.0,
    })
  );

  const polishedConcrete = reg(
    new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      map: tex.polishedConcrete,
      roughness: 0.2,
      metalness: 0.14,
    })
  );

  const curbYellowWhite = reg(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tex.curbYellowWhite,
      roughness: 0.8,
      metalness: 0.02,
    })
  );

  return {
    groundGrass,
    groundOuter,
    roadConcrete,
    plazaTile,
    wallCream,
    wallWarmWhite,
    wallYellowSoft,
    wallBlueAccent,
    trimTerracotta,
    roofGrey,
    roofDarkGrey,
    roofBlue,
    roofRedTile,
    roofDomeSilver,
    roofGold,
    goldStatue,
    steelDark,
    whiteMetal,
    woodWarm,
    trunkBark,
    canopyLeaf,
    pondWater,
    pondBank,
    wireMeshFence,
    windowOpaque,
    windowClear,
    tankConcrete,
    marbleLight,
    medicalRed,
    windowGlow,
    porchGlow,
    lampBulb,
    lampPool,
    contactShadow,
    roofLightBlue,
    wallLightBlueWainscot,
    benchCeramicTop,
    benchBaseMint,
    chalkboardGreen,
    balusterTeal,
    balusterBrown,
    roofCobaltBlue,
    buddhaMural,
    polishedConcrete,
    curbYellowWhite,
    dispose: () => {
      created.forEach((m) => m.dispose());
    },
  };
}
