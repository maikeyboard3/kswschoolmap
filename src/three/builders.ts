import * as THREE from 'three';
import type { CampusMaterials } from './materials';
import type { CampusTextures } from './textures';
import { buildCoconutTree, createSchoolPeopleSystem } from './characters';
import {
  CAMPUS_LAMP_LOCATIONS,
  CAMPUS_ROADS,
  SPINE_HEDGE_RUNS,
} from './campusLayout';

export interface BuiltCampus {
  root: THREE.Group;
  clickables: THREE.Object3D[];
  roofCutaways: Map<string, THREE.Object3D[]>;
  flagMesh: THREE.Mesh;
  flagBasePositions: Float32Array;
  nightPointLights: THREE.PointLight[];
  animateCharacters: (elapsed: number) => void;
  dispose: () => void;
}

function tagClickable(group: THREE.Object3D, locationId: string, clickables: THREE.Object3D[]) {
  group.userData.locationId = locationId;
  group.traverse((child) => {
    child.userData.locationId = locationId;
  });
  clickables.push(group);
}

export function buildCampusScene(
  mat: CampusMaterials,
  tex: CampusTextures,
  isSoftwareGl: boolean
): BuiltCampus {
  const root = new THREE.Group();
  const clickables: THREE.Object3D[] = [];
  const roofCutaways = new Map<string, THREE.Object3D[]>();
  const addRoofCutaway = (locationId: string, obj: THREE.Object3D) => {
    const arr = roofCutaways.get(locationId);
    if (arr) arr.push(obj);
    else roofCutaways.set(locationId, [obj]);
  };
  const geometries: THREE.BufferGeometry[] = [];
  const localMaterials: THREE.Material[] = [];
  const nightPointLights: THREE.PointLight[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    localMaterials.push(m);
    return m;
  };

  const addShadow = (obj: THREE.Object3D, cast = true, receive = true) => {
    obj.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) {
        c.castShadow = cast;
        c.receiveShadow = receive;
      }
    });
  };

  const addFootprintShadow = (x: number, z: number, w: number, d: number) => {
    const geo = trackGeo(new THREE.PlaneGeometry(w * 1.16, d * 1.16));
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, mat.contactShadow);
    mesh.position.set(x, 0.015, z);
    root.add(mesh);
  };

  const createGableRoof = (
    lengthX: number,
    widthZ: number,
    ridgeH: number,
    roofMat: THREE.Material,
    gableMat: THREE.Material
  ) => {
    const g = new THREE.Group();
    const shape = new THREE.Shape();
    shape.moveTo(-widthZ / 2, 0);
    shape.lineTo(widthZ / 2, 0);
    shape.lineTo(0, ridgeH);
    shape.closePath();

    const extrude = trackGeo(
      new THREE.ExtrudeGeometry(shape, {
        depth: lengthX,
        bevelEnabled: false,
      })
    );
    extrude.rotateY(Math.PI / 2);
    extrude.translate(-lengthX / 2, 0, 0);
    const gableBody = new THREE.Mesh(extrude, gableMat);
    g.add(gableBody);

    const slopeLen = Math.hypot(widthZ / 2 + 0.55, ridgeH + 0.25);
    const slopeAngle = Math.atan2(ridgeH, widthZ / 2);
    const panelGeo = trackGeo(new THREE.BoxGeometry(lengthX + 0.9, 0.22, slopeLen));

    const leftSlope = new THREE.Mesh(panelGeo, roofMat);
    leftSlope.position.set(0, ridgeH * 0.5 + 0.1, -(widthZ / 4 + 0.12));
    leftSlope.rotation.x = -slopeAngle;
    g.add(leftSlope);

    const rightSlope = new THREE.Mesh(panelGeo, roofMat);
    rightSlope.position.set(0, ridgeH * 0.5 + 0.1, widthZ / 4 + 0.12);
    rightSlope.rotation.x = slopeAngle;
    g.add(rightSlope);

    const ridgeGeo = trackGeo(new THREE.BoxGeometry(lengthX + 0.96, 0.24, 0.34));
    const ridge = new THREE.Mesh(ridgeGeo, mat.whiteMetal);
    ridge.position.set(0, ridgeH + 0.18, 0);
    g.add(ridge);

    return g;
  };

  // ════════════════════════════════════════════════════════════════
  // 1. GROUND, SURROUNDINGS, ROADS & PERIMETER FENCE
  // ════════════════════════════════════════════════════════════════
  const outerGroundGeo = trackGeo(new THREE.PlaneGeometry(420, 420));
  outerGroundGeo.rotateX(-Math.PI / 2);
  const outerGround = new THREE.Mesh(outerGroundGeo, mat.groundOuter);
  outerGround.position.y = -0.04;
  outerGround.receiveShadow = true;
  root.add(outerGround);

  const campusShape = new THREE.Shape();
  campusShape.moveTo(-64, -62);
  campusShape.lineTo(54, -62);
  campusShape.lineTo(54, 62);
  campusShape.lineTo(-34, 62);
  campusShape.closePath();

  const campusGeo = trackGeo(new THREE.ShapeGeometry(campusShape));
  campusGeo.rotateX(-Math.PI / 2);
  const campusLawn = new THREE.Mesh(campusGeo, mat.groundGrass);
  campusLawn.position.y = 0;
  campusLawn.receiveShadow = true;
  root.add(campusLawn);

  const addRoad = (x: number, z: number, w: number, d: number, rotY = 0, y = 0.03) => {
    const geo = trackGeo(new THREE.BoxGeometry(w, 0.06, d));
    const m = new THREE.Mesh(geo, mat.roadConcrete);
    m.position.set(x, y, z);
    m.rotation.y = rotY;
    m.receiveShadow = true;
    root.add(m);
  };

  CAMPUS_ROADS.forEach((road) => {
    addRoad(road.x, road.z, road.w, road.d, road.rotY ?? 0, road.y ?? 0.03);
  });

  // Perimeter Fence:
  // - South Front Fence = Wire Mesh Steel Fence (กำแพงตะแกรงเหล็กตาข่าย) + orange posts + purple flags
  // - West Perimeter Fence = Standard Solid Concrete Block Wall (กำแพงทั่วไป)
  const fencePosts: Array<[number, number]> = [];
  const addFenceSegment = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    type: 'mesh' | 'solid',
    withFlags = false
  ) => {
    const dist = Math.hypot(x2 - x1, z2 - z1);
    const steps = Math.max(2, Math.floor(dist / 3.8));
    const angle = Math.atan2(x2 - x1, z2 - z1);

    if (type === 'mesh') {
      // Low concrete curb + transparent steel wire-mesh fence panel
      const curb = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.24, 0.34, dist)),
        mat.wallWarmWhite
      );
      curb.position.set((x1 + x2) / 2, 0.17, (z1 + z2) / 2);
      curb.rotation.y = angle;
      curb.castShadow = true;
      root.add(curb);

      const meshPanel = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(dist, 1.05)),
        mat.wireMeshFence
      );
      meshPanel.position.set((x1 + x2) / 2, 0.86, (z1 + z2) / 2);
      meshPanel.rotation.y = angle + Math.PI / 2;
      root.add(meshPanel);
    } else {
      // Solid plastered wall (กำแพงทั่วไป)
      const wall = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.24, 1.45, dist)),
        mat.wallWarmWhite
      );
      wall.position.set((x1 + x2) / 2, 0.72, (z1 + z2) / 2);
      wall.rotation.y = angle;
      wall.castShadow = true;
      root.add(wall);
    }

    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const px = x1 + (x2 - x1) * t;
      const pz = z1 + (z2 - z1) * t;
      fencePosts.push([px, pz]);

      if (withFlags && i % 2 === 1) {
        const poleG = trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 1.3, 6));
        const pole = new THREE.Mesh(poleG, mat.whiteMetal);
        pole.position.set(px, 1.9, pz);
        root.add(pole);

        const flagM = trackMat(
          new THREE.MeshStandardMaterial({ color: 0x9333ea, roughness: 0.7 })
        );
        const flagG = trackGeo(new THREE.BoxGeometry(0.55, 0.35, 0.04));
        const fl = new THREE.Mesh(flagG, flagM);
        fl.position.set(px + 0.28, 2.35, pz);
        root.add(fl);
      }
    }
  };

  // South front fence = wire mesh (กำแพงตะแกรงเหล็กตาข่าย) with opening for relocated School Sign at x=-25
  addFenceSegment(-63, 54, -29.3, 54, 'mesh', true);
  addFenceSegment(-20.7, 54, -4.6, 54, 'mesh', true);
  addFenceSegment(4.6, 54, 54, 54, 'mesh', true);
  // East, North, and West fences = solid standard wall (กำแพงทั่วไป)
  addFenceSegment(54, 54, 54, -62, 'solid', false);
  addFenceSegment(54, -62, -34, -62, 'solid', false);
  addFenceSegment(-34, -62, -63, 54, 'solid', false);

  const postGeo = trackGeo(new THREE.BoxGeometry(0.32, 1.5, 0.32));
  const postInst = new THREE.InstancedMesh(postGeo, mat.trimTerracotta, fencePosts.length);
  const dummy = new THREE.Object3D();
  fencePosts.forEach(([px, pz], idx) => {
    dummy.position.set(px, 0.75, pz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    postInst.setMatrixAt(idx, dummy.matrix);
  });
  postInst.instanceMatrix.needsUpdate = true;
  postInst.computeBoundingSphere();
  postInst.castShadow = true;
  root.add(postInst);

  // ════════════════════════════════════════════════════════════════
  // 2. FRONT: ENTRANCE GATE & SCHOOL SIGN
  // ════════════════════════════════════════════════════════════════
  {
    const gateGroup = new THREE.Group();
    gateGroup.position.set(0, 0, 54);

    const leftWallGeo = trackGeo(new THREE.BoxGeometry(5.6, 1.9, 0.45));
    const leftWall = new THREE.Mesh(leftWallGeo, mat.wallCream);
    leftWall.position.set(-5.4, 0.95, 0);
    gateGroup.add(leftWall);

    const signMat = trackMat(
      new THREE.MeshStandardMaterial({ map: tex.gateWallSign, roughness: 0.7 })
    );
    const signPanel = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5.4, 1.6)), signMat);
    signPanel.position.set(-5.4, 1.0, 0.24);
    gateGroup.add(signPanel);

    const rightWall = new THREE.Mesh(leftWallGeo, mat.wallCream);
    rightWall.position.set(5.4, 0.95, 0);
    gateGroup.add(rightWall);

    const capGeo = trackGeo(new THREE.BoxGeometry(5.8, 0.25, 0.56));
    const leftCap = new THREE.Mesh(capGeo, mat.trimTerracotta);
    leftCap.position.set(-5.4, 2.0, 0);
    gateGroup.add(leftCap);
    const rightCap = new THREE.Mesh(capGeo, mat.trimTerracotta);
    rightCap.position.set(5.4, 2.0, 0);
    gateGroup.add(rightCap);

    const pillarGeo = trackGeo(new THREE.BoxGeometry(0.75, 2.75, 0.75));
    const globeGeo = trackGeo(new THREE.SphereGeometry(0.32, 12, 10));
    [-2.5, 2.5].forEach((px) => {
      const p = new THREE.Mesh(pillarGeo, mat.trimTerracotta);
      p.position.set(px, 1.38, 0);
      gateGroup.add(p);

      const globe = new THREE.Mesh(globeGeo, mat.lampBulb);
      globe.position.set(px, 2.95, 0);
      gateGroup.add(globe);
    });

    const gateLeafGeo = trackGeo(new THREE.BoxGeometry(0.12, 1.65, 2.2));
    const leftLeaf = new THREE.Mesh(gateLeafGeo, mat.whiteMetal);
    leftLeaf.position.set(-2.3, 0.9, -1.2);
    gateGroup.add(leftLeaf);
    const rightLeaf = new THREE.Mesh(gateLeafGeo, mat.whiteMetal);
    rightLeaf.position.set(2.3, 0.9, -1.2);
    gateGroup.add(rightLeaf);

    addShadow(gateGroup);
    tagClickable(gateGroup, 'entrance-gate', clickables);
    root.add(gateGroup);
  }

  // Manicured green hedges in alternating yellow-white concrete planter curbs along BOTH sides of the spine road (Photo 1)
  {
    const hedgeMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85, flatShading: true })
    );
    const hedgeCapGeo = trackGeo(new THREE.IcosahedronGeometry(0.32, 0));
    const hedgeGroup = new THREE.Group();

    const addSpineHedgeSegment = (hx: number, zMin: number, zMax: number) => {
      const len = zMax - zMin;
      if (len < 0.6) return;
      const cz = (zMin + zMax) * 0.5;

      const curb = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.68, 0.24, len + 0.16)),
        mat.curbYellowWhite
      );
      curb.position.set(hx, 0.12, cz);
      hedgeGroup.add(curb);

      const hedge = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.56, 0.64, len)),
        hedgeMat
      );
      hedge.position.set(hx, 0.56, cz);
      hedgeGroup.add(hedge);

      for (let hz = zMin + 0.45; hz <= zMax - 0.35; hz += 1.25) {
        const puff = new THREE.Mesh(hedgeCapGeo, hedgeMat);
        puff.scale.set(1.0, 0.72, 1.12);
        puff.position.set(hx, 0.9, hz);
        hedgeGroup.add(puff);
      }
    };

    SPINE_HEDGE_RUNS.forEach((run) => {
      addSpineHedgeSegment(run.x, run.zMin, run.zMax);
    });

    addShadow(hedgeGroup);
    root.add(hedgeGroup);
  }

  {
    const signGroup = new THREE.Group();
    signGroup.position.set(-25.0, 0, 54.8);

    const base = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(8.6, 0.55, 1.4)),
      mat.trimTerracotta
    );
    base.position.y = 0.28;
    signGroup.add(base);

    const boardBacking = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(5.2, 2.3, 0.4)),
      mat.trimTerracotta
    );
    boardBacking.position.set(0, 1.65, 0);
    signGroup.add(boardBacking);

    const archGeo = trackGeo(new THREE.CylinderGeometry(1.15, 1.15, 0.42, 16));
    archGeo.rotateX(Math.PI / 2);
    const arch = new THREE.Mesh(archGeo, mat.trimTerracotta);
    arch.position.set(0, 2.65, 0);
    signGroup.add(arch);

    const signMat = trackMat(
      new THREE.MeshStandardMaterial({ map: tex.schoolSignMain, roughness: 0.45 })
    );
    const frontFace = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(4.9, 2.0)), signMat);
    frontFace.position.set(0, 1.68, 0.22);
    signGroup.add(frontFace);

    const plaqueGeo = trackGeo(new THREE.BoxGeometry(1.45, 1.85, 0.32));
    const pMat = trackMat(
      new THREE.MeshStandardMaterial({ map: tex.philosophySign, roughness: 0.5 })
    );
    const mMat = trackMat(
      new THREE.MeshStandardMaterial({ map: tex.mottoSign, roughness: 0.5 })
    );

    const leftPlaque = new THREE.Mesh(plaqueGeo, mat.trimTerracotta);
    leftPlaque.position.set(-3.45, 1.42, 0);
    signGroup.add(leftPlaque);
    const leftFace = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.3, 1.6)), pMat);
    leftFace.position.set(-3.45, 1.42, 0.17);
    signGroup.add(leftFace);

    const rightPlaque = new THREE.Mesh(plaqueGeo, mat.trimTerracotta);
    rightPlaque.position.set(3.45, 1.42, 0);
    signGroup.add(rightPlaque);
    const rightFace = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.3, 1.6)), mMat);
    rightFace.position.set(3.45, 1.42, 0.17);
    signGroup.add(rightFace);

    const shrubGeo = trackGeo(new THREE.IcosahedronGeometry(0.45, 0));
    const shrubMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.85, flatShading: true })
    );
    for (let sx = -3.6; sx <= 3.6; sx += 1.2) {
      const sh = new THREE.Mesh(shrubGeo, shrubMat);
      sh.position.set(sx, 0.45, 0.8);
      sh.scale.set(1.2, 0.8, 0.9);
      signGroup.add(sh);
    }

    addShadow(signGroup);
    tagClickable(signGroup, 'school-sign', clickables);
    root.add(signGroup);
  }

  // ════════════════════════════════════════════════════════════════
  // 3. CENTRAL ZONE: BASKETBALL, BEACH VOLLEYBALL, FUTSAL+FLAGPOLE,
  //    2 SALAS, BUDDHA PAVILION, SPIRIT HOUSE, BUILDINGS 1 & 2, GARAGE
  // ════════════════════════════════════════════════════════════════
  // Basketball Court (-7.0, 0, 44) - first on left upon entering gate
  {
    const bb = new THREE.Group();
    bb.position.set(-7.0, 0, 44);

    const slab = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(8.2, 0.12, 11.0)),
      mat.plazaTile
    );
    slab.position.y = 0.06;
    slab.receiveShadow = true;
    bb.add(slab);

    const courtMat = trackMat(
      new THREE.MeshStandardMaterial({ map: tex.basketballCourt, roughness: 0.72 })
    );
    const surface = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(7.6, 10.4)),
      courtMat
    );
    surface.rotation.x = -Math.PI / 2;
    surface.position.y = 0.135;
    surface.receiveShadow = true;
    bb.add(surface);

    // 2 Basketball Hoops (North & South ends)
    const poleGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 3.1, 8));
    const boardGeo = trackGeo(new THREE.BoxGeometry(1.4, 0.95, 0.08));
    const hoopGeo = trackGeo(new THREE.TorusGeometry(0.24, 0.04, 6, 12));
    hoopGeo.rotateX(Math.PI / 2);

    [
      [-5.1, 1],
      [5.1, -1],
    ].forEach(([hz, dir]) => {
      const pole = new THREE.Mesh(poleGeo, mat.steelDark);
      pole.position.set(0, 1.55, hz);
      bb.add(pole);

      const arm = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.12, 0.12, 0.8)),
        mat.steelDark
      );
      arm.position.set(0, 2.85, hz + dir * 0.35);
      bb.add(arm);

      const board = new THREE.Mesh(boardGeo, mat.whiteMetal);
      board.position.set(0, 2.9, hz + dir * 0.72);
      bb.add(board);

      const hoop = new THREE.Mesh(hoopGeo, mat.trimTerracotta);
      hoop.position.set(0, 2.55, hz + dir * 1.02);
      bb.add(hoop);
    });

    addShadow(bb, true, true);
    tagClickable(bb, 'basketball-court', clickables);
    root.add(bb);
  }

  // Beach Volleyball Court (-16.2, 0, 44) - next to Basketball Court
  {
    const vb = new THREE.Group();
    vb.position.set(-16.2, 0, 44);

    const frame = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(8.2, 0.2, 11.0)),
      mat.woodWarm
    );
    frame.position.y = 0.1;
    vb.add(frame);

    const sandMat = trackMat(
      new THREE.MeshStandardMaterial({ map: tex.beachVolleyballCourt, roughness: 0.94 })
    );
    const sand = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(7.6, 10.4)),
      sandMat
    );
    sand.rotation.x = -Math.PI / 2;
    sand.position.y = 0.215;
    sand.receiveShadow = true;
    vb.add(sand);

    // Volleyball Net & Posts across the middle (X axis)
    const vPostGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 2.45, 8));
    [-3.5, 3.5].forEach((px) => {
      const p = new THREE.Mesh(vPostGeo, mat.steelDark);
      p.position.set(px, 1.35, 0);
      vb.add(p);
    });
    const netMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
      })
    );
    const net = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(7.0, 0.9)), netMat);
    net.position.set(0, 1.95, 0);
    vb.add(net);

    const topTape = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(7.05, 0.08, 0.06)),
      mat.whiteMetal
    );
    topTape.position.set(0, 2.42, 0);
    vb.add(topTape);

    const ball = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.22, 10, 10)),
      mat.roofGold
    );
    ball.position.set(0.8, 0.42, 2.0);
    vb.add(ball);

    addShadow(vb, true, true);
    tagClickable(vb, 'beach-volleyball-court', clickables);
    root.add(vb);
  }

  // Joined Futsal Court (-15.5, 0, 27) & Flagpole Plaza (-15.5, 0, 19)
  // Continuous concrete assembly plaza spanning Z = [16.5 .. 31.8]
  {
    const sharedPlaza = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(14.5, 0.14, 15.6)),
      mat.plazaTile
    );
    sharedPlaza.position.set(-15.5, 0.07, 24.2);
    sharedPlaza.receiveShadow = true;
    root.add(sharedPlaza);
  }

  // Futsal Court (-15.5, 0, 27)
  {
    const fsGroup = new THREE.Group();
    fsGroup.position.set(-15.5, 0, 27);

    const courtMat = trackMat(
      new THREE.MeshStandardMaterial({ map: tex.futsalCourt, roughness: 0.72 })
    );
    const surface = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(13.6, 9.2)), courtMat);
    surface.rotation.x = -Math.PI / 2;
    surface.position.y = 0.155;
    surface.receiveShadow = true;
    fsGroup.add(surface);

    const postG = trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 1.35, 8));
    const barG = trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 8));
    barG.rotateX(Math.PI / 2);
    [-6.1, 6.1].forEach((gx) => {
      const p1 = new THREE.Mesh(postG, mat.whiteMetal);
      p1.position.set(gx, 0.78, -1.1);
      fsGroup.add(p1);
      const p2 = new THREE.Mesh(postG, mat.whiteMetal);
      p2.position.set(gx, 0.78, 1.1);
      fsGroup.add(p2);
      const bar = new THREE.Mesh(barG, mat.whiteMetal);
      bar.position.set(gx, 1.44, 0);
      fsGroup.add(bar);
    });

    addShadow(fsGroup, true, true);
    tagClickable(fsGroup, 'futsal-court', clickables);
    root.add(fsGroup);
  }

  // Reusable White Ceramic-Tiled Concrete Bench Row (Photo 2)
  const buildTiledBenchRow = (
    xs: number[],
    z: number,
    benchLen = 2.15
  ) => {
    const rowGroup = new THREE.Group();
    const spanX = xs[xs.length - 1] - xs[0] + benchLen + 0.6;
    const midX = (xs[0] + xs[xs.length - 1]) / 2;

    // Pale mint-green tiled walkway base strip beneath the bench row
    const baseStrip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(spanX, 0.06, 0.95)),
      mat.benchBaseMint
    );
    baseStrip.position.set(midX, 0.03, z);
    baseStrip.receiveShadow = true;
    rowGroup.add(baseStrip);

    const legGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.36, 0.52));
    const topGeo = trackGeo(new THREE.BoxGeometry(benchLen, 0.08, 0.58));
    xs.forEach((bx) => {
      [-benchLen * 0.4, 0, benchLen * 0.4].forEach((lx) => {
        const leg = new THREE.Mesh(legGeo, mat.steelDark);
        leg.position.set(bx + lx, 0.24, z);
        rowGroup.add(leg);
      });
      const top = new THREE.Mesh(topGeo, mat.benchCeramicTop);
      top.position.set(bx, 0.46, z);
      rowGroup.add(top);
    });

    addShadow(rowGroup, true, true);
    return rowGroup;
  };

  // Row of 5 white-tiled concrete benches beside Futsal Court (z = 32.7, between court and cross road)
  {
    const futsalBenches = buildTiledBenchRow([-20.8, -18.2, -15.6, -13.0, -10.4], 32.7, 2.1);
    tagClickable(futsalBenches, 'futsal-court', clickables);
    root.add(futsalBenches);
  }

  // Row of 3 white-tiled concrete benches along Beach Volleyball Court North edge (z = 37.55)
  {
    const vbBenches = buildTiledBenchRow([-18.9, -16.2, -13.5], 37.55, 2.15);
    tagClickable(vbBenches, 'beach-volleyball-court', clickables);
    root.add(vbBenches);
  }

  // 2 Rest Salas at West corners of Futsal Court (-24.8, 22.8) and (-24.8, 30.2)
  // Rotated 90° (rotation.y = Math.PI / 2) so open walk-through runs North-South and benches sit along East/West edges!
  {
    const salasGroup = new THREE.Group();
    const buildSala = (sx: number, sz: number) => {
      const s = new THREE.Group();
      s.position.set(sx, 0, sz);
      s.rotation.y = Math.PI / 2;

      const floor = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(2.7, 0.16, 2.8)),
        mat.plazaTile
      );
      floor.position.y = 0.08;
      s.add(floor);

      // 4 Tall Cylindrical Concrete Columns
      const colGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.15, 2.25, 10));
      [
        [-1.08, -1.12],
        [1.08, -1.12],
        [-1.08, 1.12],
        [1.08, 1.12],
      ].forEach(([cx, cz]) => {
        const col = new THREE.Mesh(colGeo, mat.wallWarmWhite);
        col.position.set(cx, 1.28, cz);
        s.add(col);
      });

      // 2 Low Concrete Seating Walls / Benches connecting columns
      const ledgeGeo = trackGeo(new THREE.BoxGeometry(2.15, 0.48, 0.28));
      [-1.12, 1.12].forEach((lz) => {
        const ledge = new THREE.Mesh(ledgeGeo, mat.wallCream);
        ledge.position.set(0, 0.4, lz);
        s.add(ledge);
      });

      // Light-blue Corrugated Gable Roof with dark-brown wooden gable infill
      const roof = createGableRoof(2.8, 2.75, 1.12, mat.roofLightBlue, mat.woodWarm);
      roof.position.y = 2.4;
      s.add(roof);
      addRoofCutaway('salas-futsal', roof);

      const lantern = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.14, 8, 8)),
        mat.lampBulb
      );
      lantern.position.set(0, 2.28, 0);
      s.add(lantern);

      return s;
    };

    salasGroup.add(buildSala(-24.8, 22.8));
    salasGroup.add(buildSala(-24.8, 30.2));
    addShadow(salasGroup);
    tagClickable(salasGroup, 'salas-futsal', clickables);
    root.add(salasGroup);
  }

  // Flagpole (-15.5, 0, 19) directly attached north of Futsal Court
  // Wide stepped concrete stage, white chain-post perimeter railing, central stepped pedestal,
  // tall main Thai flagpole + 8 side ceremonial flagpoles (4 Thai left + 4 yellow right), plus 2 trimmed shrubs
  let flagMesh!: THREE.Mesh;
  let flagBasePositions!: Float32Array;
  {
    const fpGroup = new THREE.Group();
    fpGroup.position.set(-15.5, 0, 19);

    // Wide elevated concrete stage terrace
    const stageDeck = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(8.4, 0.88, 2.6)),
      mat.plazaTile
    );
    stageDeck.position.set(0, 0.44, -0.3);
    fpGroup.add(stageDeck);

    // 4 Wide concrete front steps facing South (+Z) toward Futsal court
    for (let s = 0; s < 4; s++) {
      const step = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(8.4, 0.22, 0.34)),
        mat.wallWarmWhite
      );
      step.position.set(0, 0.11 + s * 0.22, 1.85 - s * 0.3);
      fpGroup.add(step);
    }

    // White chain-post bollards around West, East, Rear, and outer Front wings (leaving center stairs open)
    const bollardGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.065, 0.78, 8));
    const bollardCapGeo = trackGeo(new THREE.SphereGeometry(0.07, 8, 8));
    const bollardCoords: Array<[number, number]> = [
      // Front left & right edge wings
      [-4.0, 0.85],
      [-3.1, 0.85],
      [-2.2, 0.85],
      [2.2, 0.85],
      [3.1, 0.85],
      [4.0, 0.85],
      // Left & right side edges
      [-4.0, -0.3],
      [-4.0, -1.45],
      [4.0, -0.3],
      [4.0, -1.45],
    ];
    bollardCoords.forEach(([bx, bz]) => {
      const post = new THREE.Mesh(bollardGeo, mat.whiteMetal);
      post.position.set(bx, 1.27, bz);
      fpGroup.add(post);
      const cap = new THREE.Mesh(bollardCapGeo, mat.whiteMetal);
      cap.position.set(bx, 1.68, bz);
      fpGroup.add(cap);
    });

    // Connecting dark chains along bollard segments
    const chainRuns: Array<[number, number, number, number]> = [
      [-4.0, 0.85, -2.2, 0.85],
      [2.2, 0.85, 4.0, 0.85],
      [-4.0, 0.85, -4.0, -1.45],
      [4.0, 0.85, 4.0, -1.45],
    ];
    chainRuns.forEach(([x1, z1, x2, z2]) => {
      const len = Math.hypot(x2 - x1, z2 - z1);
      const chain = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.025, 0.025, len, 6)),
        mat.steelDark
      );
      chain.position.set((x1 + x2) / 2, 1.48, (z1 + z2) / 2);
      if (Math.abs(x2 - x1) > Math.abs(z2 - z1)) {
        chain.rotation.z = Math.PI / 2;
      } else {
        chain.rotation.x = Math.PI / 2;
      }
      fpGroup.add(chain);
    });

    // Central raised stepped pedestal at rear center of stage
    const ped1 = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.4, 0.45, 1.2)),
      mat.wallWarmWhite
    );
    ped1.position.set(0, 1.1, -0.8);
    fpGroup.add(ped1);

    const ped2 = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.92, 0.48, 0.92)),
      mat.plazaTile
    );
    ped2.position.set(0, 1.56, -0.8);
    fpGroup.add(ped2);

    // Main Central Tall Thai Flagpole
    const pole = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.075, 0.14, 11.2, 10)),
      mat.whiteMetal
    );
    pole.position.set(0, 7.2, -0.8);
    fpGroup.add(pole);

    const finial = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.24, 10, 10)),
      mat.goldStatue
    );
    finial.position.set(0, 12.9, -0.8);
    fpGroup.add(finial);

    const flagGeo = trackGeo(new THREE.PlaneGeometry(3.2, 2.0, 14, 4));
    flagGeo.translate(1.65, 0, 0);
    flagBasePositions = new Float32Array(flagGeo.attributes.position.array);
    const flagMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: tex.thaiFlag,
        side: THREE.DoubleSide,
        roughness: 0.75,
      })
    );
    flagMesh = new THREE.Mesh(flagGeo, flagMat);
    flagMesh.position.set(0.08, 11.5, -0.8);
    fpGroup.add(flagMesh);

    // 8 Flanking Ceremonial Flagpoles (4 Thai left, 4 Yellow royal flags right)
    const sidePoleGeo = trackGeo(new THREE.CylinderGeometry(0.035, 0.045, 4.6, 6));
    const sleeveGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.09, 0.65, 6));
    const smallFlagGeo = trackGeo(new THREE.BoxGeometry(0.72, 0.46, 0.04));
    const smallThaiMat = trackMat(
      new THREE.MeshStandardMaterial({ map: tex.thaiFlag, roughness: 0.7 })
    );
    const yellowFlagMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.65 })
    );

    [-3.3, -2.5, -1.7, -0.95].forEach((fx) => {
      const sleeve = new THREE.Mesh(sleeveGeo, mat.wallWarmWhite);
      sleeve.position.set(fx, 1.2, -1.15);
      fpGroup.add(sleeve);

      const sp = new THREE.Mesh(sidePoleGeo, mat.whiteMetal);
      sp.position.set(fx, 3.5, -1.15);
      fpGroup.add(sp);

      const fl = new THREE.Mesh(smallFlagGeo, smallThaiMat);
      fl.position.set(fx + 0.36, 5.5, -1.15);
      fpGroup.add(fl);
    });

    [0.95, 1.7, 2.5, 3.3].forEach((fx) => {
      const sleeve = new THREE.Mesh(sleeveGeo, mat.wallWarmWhite);
      sleeve.position.set(fx, 1.2, -1.15);
      fpGroup.add(sleeve);

      const sp = new THREE.Mesh(sidePoleGeo, mat.whiteMetal);
      sp.position.set(fx, 3.5, -1.15);
      fpGroup.add(sp);

      const fl = new THREE.Mesh(smallFlagGeo, yellowFlagMat);
      fl.position.set(fx + 0.36, 5.5, -1.15);
      fpGroup.add(fl);
    });

    addShadow(fpGroup, true, true);
    tagClickable(fpGroup, 'flagpole', clickables);
    root.add(fpGroup);
  }

  // Spaced row of trimmed green trees/shrubs behind the Flagpole stage (z = 16.2),
  // spanning evenly from beside Spirit House (-5.6) to behind Rest Salas (-24.6)!
  {
    const rearTrimGroup = new THREE.Group();
    const trimShrubMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85, flatShading: true })
    );
    const shrubTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.12, 0.16, 0.85, 6));
    const shrubCrownGeo = trackGeo(new THREE.IcosahedronGeometry(0.88, 0));
    [-5.6, -9.4, -13.2, -17.0, -20.8, -24.6].forEach((tx, idx) => {
      const trunk = new THREE.Mesh(shrubTrunkGeo, mat.trunkBark);
      trunk.position.set(tx, 0.42, 16.2);
      rearTrimGroup.add(trunk);

      const bush = new THREE.Mesh(shrubCrownGeo, trimShrubMat);
      bush.scale.set(1.0, 1.28 + (idx % 2) * 0.12, 1.0);
      bush.position.set(tx, 1.65, 16.2);
      rearTrimGroup.add(bush);
    });
    addShadow(rearTrimGroup);
    root.add(rearTrimGroup);
  }

  // Buddha Statue Pavilion (-4.4, 0, 27.2) matching Photos 1 & 2:
  // Brown-framed concrete balustrade with pale teal turned balusters (open East entrance),
  // 4 cream columns, solid cream rear (West) wall with painted Bodhi mural, light-blue corrugated roof
  // with deep cobalt-blue front/rear gables & lower projecting eave, plus Golden Mara-Vijaya Buddha!
  {
    const bpGroup = new THREE.Group();
    bpGroup.position.set(-4.4, 0, 27.2);

    // Outer concrete terrace & East entrance step
    const terrace = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.6, 0.24, 3.6)),
      mat.plazaTile
    );
    terrace.position.y = 0.12;
    bpGroup.add(terrace);

    const eastStep = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.45, 0.14, 1.55)),
      mat.plazaTile
    );
    eastStep.position.set(1.9, 0.07, 0);
    bpGroup.add(eastStep);

    // Brown-trimmed concrete balustrade with pale cyan-green turned balusters (Photos 1 & 2)
    const addBalustradeRun = (
      x1: number,
      z1: number,
      x2: number,
      z2: number,
      count: number
    ) => {
      const len = Math.hypot(x2 - x1, z2 - z1);
      const cx = (x1 + x2) * 0.5;
      const cz = (z1 + z2) * 0.5;
      const alongX = Math.abs(x2 - x1) >= Math.abs(z2 - z1);

      const botRail = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(alongX ? len : 0.16, 0.14, alongX ? 0.16 : len)),
        mat.balusterBrown
      );
      botRail.position.set(cx, 0.31, cz);
      bpGroup.add(botRail);

      const topRail = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(alongX ? len + 0.06 : 0.18, 0.12, alongX ? 0.18 : len + 0.06)),
        mat.balusterBrown
      );
      topRail.position.set(cx, 0.92, cz);
      bpGroup.add(topRail);

      const bGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.065, 0.48, 8));
      for (let i = 1; i <= count; i++) {
        const t = i / (count + 1);
        const bal = new THREE.Mesh(bGeo, mat.balusterTeal);
        bal.position.set(x1 + (x2 - x1) * t, 0.62, z1 + (z2 - z1) * t);
        bpGroup.add(bal);
      }
    };

    const bPostGeo = trackGeo(new THREE.BoxGeometry(0.2, 0.8, 0.2));
    [
      [-1.72, -1.72],
      [1.72, -1.72],
      [-1.72, 1.72],
      [1.72, 1.72],
      [1.72, -0.72],
      [1.72, 0.72],
    ].forEach(([px, pz]) => {
      const post = new THREE.Mesh(bPostGeo, mat.balusterBrown);
      post.position.set(px, 0.62, pz);
      bpGroup.add(post);
    });

    addBalustradeRun(-1.72, -1.72, 1.72, -1.72, 10); // North balustrade
    addBalustradeRun(-1.72, 1.72, 1.72, 1.72, 10); // South balustrade
    addBalustradeRun(-1.72, -1.72, -1.72, 1.72, 10); // West balustrade (behind)
    addBalustradeRun(1.72, -1.72, 1.72, -0.72, 3); // East front North wing
    addBalustradeRun(1.72, 0.72, 1.72, 1.72, 3); // East front South wing

    // Inner raised cream sanctuary platform
    const innerPlatform = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.35, 0.28, 2.35)),
      mat.wallCream
    );
    innerPlatform.position.set(-0.22, 0.38, 0);
    bpGroup.add(innerPlatform);

    // Low cream side ledges on North & South between columns (matching Photo 2)
    [-1.12, 1.12].forEach((lz) => {
      const sideCurb = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(2.25, 0.42, 0.16)),
        mat.wallCream
      );
      sideCurb.position.set(-0.22, 0.72, lz);
      bpGroup.add(sideCurb);
    });

    // Solid Cream Rear Wall (West -X) + Painted Bodhi-Tree Backdrop Mural (Photos 1 & 2)
    const rearWall = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.18, 2.1, 2.35)),
      mat.wallCream
    );
    rearWall.position.set(-1.32, 1.56, 0);
    bpGroup.add(rearWall);

    const muralPanel = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(2.1, 1.85)),
      mat.buddhaMural
    );
    muralPanel.rotation.y = Math.PI / 2;
    muralPanel.position.set(-1.21, 1.54, 0);
    bpGroup.add(muralPanel);

    // 4 Cream Pavilion Columns supporting roof
    const pGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.125, 2.25, 10));
    [
      [-1.28, -1.1],
      [0.85, -1.1],
      [-1.28, 1.1],
      [0.85, 1.1],
    ].forEach(([px, pz]) => {
      const p = new THREE.Mesh(pGeo, mat.wallCream);
      p.position.set(px, 1.62, pz);
      bpGroup.add(p);
    });

    // Light-blue Corrugated Gable Roof + Deep Cobalt-Blue Gable Triangles + Lower Light-Blue Eave Skirt (Photos 1 & 2)
    const roofGroup = new THREE.Group();
    roofGroup.position.set(-0.22, 2.72, 0);

    const lowerSkirt = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.2, 0.12, 3.15)),
      mat.roofLightBlue
    );
    lowerSkirt.position.y = 0.06;
    roofGroup.add(lowerSkirt);

    // Main Gable Roof running East-West (ridge along X so cobalt blue gables face East front & West back!)
    const mainRoof = createGableRoof(2.95, 2.85, 1.38, mat.roofLightBlue, mat.roofCobaltBlue);
    mainRoof.position.y = 0.12;
    roofGroup.add(mainRoof);

    // Subtle crisp blue fascia trim
    const ridgeTrim = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.05, 0.12, 0.18)),
      mat.whiteMetal
    );
    ridgeTrim.position.y = 1.62;
    roofGroup.add(ridgeTrim);

    bpGroup.add(roofGroup);
    addRoofCutaway('buddha-pavilion', roofGroup);

    // Golden Seated Mara-Vijaya Buddha Sculpture (facing East +X toward main spine road)
    const buddha = new THREE.Group();
    buddha.position.set(-0.28, 0.52, 0);
    buddha.rotation.y = Math.PI / 2;

    const footGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.1, 0.14));
    [
      [-0.74, 0.4],
      [0.74, 0.4],
      [-0.74, -0.4],
      [0.74, -0.4],
    ].forEach(([fx, fz]) => {
      const foot = new THREE.Mesh(footGeo, mat.goldStatue);
      foot.position.set(fx, 0.05, fz);
      buddha.add(foot);
    });

    const baseLower = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.8, 0.92, 0.22, 8)),
      mat.goldStatue
    );
    baseLower.scale.set(1.0, 1, 0.62);
    baseLower.position.y = 0.16;
    buddha.add(baseLower);

    const basePlate = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.84, 0.12, 0.06)),
      mat.roofGold
    );
    basePlate.position.set(0, 0.16, 0.52);
    buddha.add(basePlate);

    const lotusLower = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.72, 0.8, 0.12, 14)),
      mat.roofGold
    );
    lotusLower.scale.set(1.0, 1, 0.62);
    lotusLower.position.y = 0.32;
    buddha.add(lotusLower);

    const lotusUpper = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.78, 0.68, 0.14, 14)),
      mat.goldStatue
    );
    lotusUpper.scale.set(1.0, 1, 0.62);
    lotusUpper.position.y = 0.44;
    buddha.add(lotusUpper);

    const petalGeo = trackGeo(new THREE.ConeGeometry(0.06, 0.1, 4));
    for (let i = -5; i <= 5; i++) {
      const ang = (i / 5) * 1.35;
      const pet = new THREE.Mesh(petalGeo, mat.goldStatue);
      pet.position.set(Math.sin(ang) * 0.74, 0.45, Math.cos(ang) * 0.46);
      pet.rotation.x = 0.25;
      buddha.add(pet);
    }

    const lap = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.65, 0.7, 0.22, 12)),
      mat.goldStatue
    );
    lap.scale.set(1.06, 1, 0.56);
    lap.position.set(0, 0.6, 0.04);
    buddha.add(lap);

    const kneeGeo = trackGeo(new THREE.SphereGeometry(0.2, 10, 8));
    [-0.55, 0.55].forEach((kx) => {
      const knee = new THREE.Mesh(kneeGeo, mat.goldStatue);
      knee.scale.set(1.25, 0.78, 1.05);
      knee.position.set(kx, 0.6, 0.14);
      buddha.add(knee);
    });

    const shin = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.11, 0.12, 0.88, 8)),
      mat.goldStatue
    );
    shin.rotation.z = Math.PI / 2;
    shin.rotation.y = 0.08;
    shin.position.set(0, 0.63, 0.21);
    buddha.add(shin);

    const waist = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 0.32, 12)),
      mat.goldStatue
    );
    waist.scale.set(1.12, 1, 0.78);
    waist.position.set(0, 0.86, -0.02);
    buddha.add(waist);

    const chest = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.3, 0.24, 0.42, 12)),
      mat.goldStatue
    );
    chest.scale.set(1.18, 1, 0.76);
    chest.position.set(0, 1.2, -0.02);
    buddha.add(chest);

    const sash = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.17, 0.7, 0.32)),
      mat.roofGold
    );
    sash.position.set(0.17, 1.14, 0.01);
    sash.rotation.z = 0.22;
    buddha.add(sash);

    const foldGeo = trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.54, 6));
    [0.08, 0.0, -0.08].forEach((fy, idx) => {
      const fold = new THREE.Mesh(foldGeo, mat.roofGold);
      fold.rotation.z = Math.PI * 0.36;
      fold.position.set(0.02, 1.16 + fy - idx * 0.02, 0.2);
      buddha.add(fold);
    });

    const leftUpperArm = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.09, 0.08, 0.5, 8)),
      mat.goldStatue
    );
    leftUpperArm.position.set(0.34, 1.1, 0.02);
    leftUpperArm.rotation.z = 0.16;
    buddha.add(leftUpperArm);

    const leftForearm = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.075, 0.07, 0.4, 8)),
      mat.goldStatue
    );
    leftForearm.rotation.z = Math.PI / 2 - 0.18;
    leftForearm.rotation.y = -0.35;
    leftForearm.position.set(0.21, 0.77, 0.14);
    buddha.add(leftForearm);

    const leftPalm = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.14, 0.045, 0.11)),
      mat.goldStatue
    );
    leftPalm.position.set(0.02, 0.72, 0.2);
    buddha.add(leftPalm);

    const rightUpperArm = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.09, 0.08, 0.54, 8)),
      mat.goldStatue
    );
    rightUpperArm.position.set(-0.35, 1.08, 0.04);
    rightUpperArm.rotation.z = -0.18;
    rightUpperArm.rotation.x = 0.14;
    buddha.add(rightUpperArm);

    const rightForearm = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.075, 0.065, 0.42, 8)),
      mat.goldStatue
    );
    rightForearm.position.set(-0.44, 0.76, 0.15);
    rightForearm.rotation.z = -0.22;
    rightForearm.rotation.x = 0.36;
    buddha.add(rightForearm);

    const rightHand = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.11, 0.15, 0.05)),
      mat.goldStatue
    );
    rightHand.position.set(-0.5, 0.56, 0.25);
    rightHand.rotation.x = 0.35;
    buddha.add(rightHand);

    const neck = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.1, 0.12, 0.15, 10)),
      mat.goldStatue
    );
    neck.position.set(0, 1.45, 0);
    buddha.add(neck);

    const head = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.21, 14, 12)),
      mat.goldStatue
    );
    head.scale.set(0.92, 1.1, 0.96);
    head.position.set(0, 1.67, 0.02);
    buddha.add(head);

    const earGeo = trackGeo(new THREE.CylinderGeometry(0.03, 0.024, 0.22, 6));
    [-0.2, 0.2].forEach((ex) => {
      const ear = new THREE.Mesh(earGeo, mat.goldStatue);
      ear.position.set(ex, 1.62, 0.01);
      buddha.add(ear);
    });

    const eyeMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x3f2e12, roughness: 0.5 })
    );
    const eyeGeo = trackGeo(new THREE.BoxGeometry(0.045, 0.014, 0.02));
    [-0.068, 0.068].forEach((ex) => {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(ex, 1.69, 0.205);
      buddha.add(eye);
    });

    const crown = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.195, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55)),
      mat.roofGold
    );
    crown.position.set(0, 1.75, 0.01);
    buddha.add(crown);

    const ushnisha = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.09, 10, 8)),
      mat.goldStatue
    );
    ushnisha.position.set(0, 1.95, 0.01);
    buddha.add(ushnisha);

    const flame = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(0.05, 0.32, 8)),
      mat.goldStatue
    );
    flame.position.set(0, 2.15, 0.01);
    buddha.add(flame);

    bpGroup.add(buddha);

    const lantern = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.14, 8, 8)),
      mat.lampBulb
    );
    lantern.position.set(0.4, 2.55, 0);
    bpGroup.add(lantern);

    addShadow(bpGroup);
    tagClickable(bpGroup, 'buddha-pavilion', clickables);
    root.add(bpGroup);

    // Giant Bodhi Tree (ต้นโพธิ์ใหญ่), Tamarind Tree (ต้นมะขาม), and 2 Marble Table & Bench Sets behind Buddha Pavilion (Photo 2)
    const bodhiScene = new THREE.Group();
    const bodhiLeafMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.82, flatShading: true })
    );
    const bodhiLightLeafMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.84, flatShading: true })
    );
    const tamarindLeafMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85, flatShading: true })
    );

    // 1. Giant Bodhi Tree at (-7.35, 0, 27.8) right behind Buddha Pavilion
    const bodhi = new THREE.Group();
    bodhi.position.set(-7.35, 0, 27.8);
    const bTrunk = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.36, 0.62, 3.3, 8)),
      mat.trunkBark
    );
    bTrunk.position.y = 1.65;
    bodhi.add(bTrunk);

    [
      [-0.75, 3.2, 0.55, 0.45, 0.3],
      [0.85, 3.1, -0.45, -0.42, -0.25],
      [-0.25, 3.5, -0.85, 0.25, -0.4],
      [0.35, 3.4, 0.8, -0.25, 0.38],
    ].forEach(([bx, by, bz, rz, rx]) => {
      const branch = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.15, 0.26, 2.2, 6)),
        mat.trunkBark
      );
      branch.position.set(bx, by, bz);
      branch.rotation.set(rx, 0, rz);
      bodhi.add(branch);
    });

    const bPuffGeo = trackGeo(new THREE.IcosahedronGeometry(1.75, 1));
    [
      [0, 5.1, 0, 1.35, 0.92, true],
      [-1.4, 4.4, 0.9, 1.05, 0.82, false],
      [1.35, 4.5, -0.85, 1.1, 0.85, true],
      [-1.1, 4.5, -1.1, 1.0, 0.8, false],
      [1.15, 4.3, 1.15, 1.05, 0.82, true],
      [0, 6.0, 0.1, 1.05, 0.78, true],
    ].forEach(([cx, cy, cz, sx, sy, light]) => {
      const puff = new THREE.Mesh(bPuffGeo, light ? bodhiLightLeafMat : bodhiLeafMat);
      puff.position.set(cx as number, cy as number, cz as number);
      puff.scale.set(sx as number, sy as number, sx as number);
      bodhi.add(puff);
    });
    bodhiScene.add(bodhi);

    // 2. Tamarind Tree (ต้นมะขาม) behind Buddha Pavilion at (-7.55, 0, 24.3)
    const tamarind = new THREE.Group();
    tamarind.position.set(-7.55, 0, 24.3);
    const tTrunk = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.24, 0.38, 3.0, 7)),
      mat.trunkBark
    );
    tTrunk.position.y = 1.5;
    tamarind.add(tTrunk);
    const tCrownGeo = trackGeo(new THREE.IcosahedronGeometry(1.3, 1));
    [
      [0, 3.9, 0, 1.15],
      [-0.85, 3.4, 0.6, 0.88],
      [0.85, 3.5, -0.5, 0.9],
      [0.2, 4.7, 0.1, 0.85],
    ].forEach(([cx, cy, cz, sc]) => {
      const c = new THREE.Mesh(tCrownGeo, tamarindLeafMat);
      c.position.set(cx, cy, cz);
      c.scale.set(sc * 1.1, sc * 0.8, sc * 1.1);
      tamarind.add(c);
    });
    bodhiScene.add(tamarind);

    // 3. Two Marble Table & Curved Bench Sets (โต๊ะม้าหินอ่อน) under the Bodhi Tree shade
    const buildMarbleTableSet = (mx: number, mz: number) => {
      const ms = new THREE.Group();
      ms.position.set(mx, 0, mz);
      const tblPed = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.18, 0.24, 0.66, 8)),
        mat.marbleLight
      );
      tblPed.position.y = 0.33;
      ms.add(tblPed);
      const tblTop = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.62, 0.62, 0.08, 12)),
        mat.marbleLight
      );
      tblTop.position.y = 0.68;
      ms.add(tblTop);

      const stoolTopGeo = trackGeo(new THREE.BoxGeometry(0.62, 0.08, 0.3));
      const stoolLegGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.38, 0.24));
      [
        [0, 0.88, 0],
        [0, -0.88, 0],
        [0.88, 0, Math.PI / 2],
        [-0.88, 0, Math.PI / 2],
      ].forEach(([sx, sz, rot]) => {
        const sg = new THREE.Group();
        sg.position.set(sx, 0, sz);
        sg.rotation.y = rot;
        const sl = new THREE.Mesh(stoolLegGeo, mat.marbleLight);
        sl.position.y = 0.19;
        sg.add(sl);
        const st = new THREE.Mesh(stoolTopGeo, mat.marbleLight);
        st.position.y = 0.42;
        sg.add(st);
        ms.add(sg);
      });
      return ms;
    };

    bodhiScene.add(buildMarbleTableSet(-7.25, 26.25));
    bodhiScene.add(buildMarbleTableSet(-7.25, 29.25));

    addShadow(bodhiScene);
    root.add(bodhiScene);
  }

  // Spirit House (-4.6, 0, 21.5) matching Photo 1:
  // Stepped concrete base with companion tall White-Gold San Phra Phum (South) & shorter San Ta Yai (North)
  // plus trimmed rounded green cone shrubs behind them
  {
    const shGroup = new THREE.Group();
    shGroup.position.set(-4.6, 0, 21.5);

    const base = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.35, 0.2, 3.15)),
      mat.plazaTile
    );
    base.position.y = 0.1;
    shGroup.add(base);

    const eastStep = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.35, 0.1, 2.2)),
      mat.wallWarmWhite
    );
    eastStep.position.set(1.25, 0.05, 0);
    shGroup.add(eastStep);

    // 1. Taller Tiered San Phra Phum (South/left side in Photo 1, local z = +0.62)
    {
      const mainShrine = new THREE.Group();
      mainShrine.position.set(-0.25, 0.2, 0.62);

      const plinth = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.95, 0.14, 0.95)),
        mat.wallWarmWhite
      );
      plinth.position.y = 0.07;
      mainShrine.add(plinth);

      const pedestal = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.16, 0.26, 1.35, 8)),
        mat.wallWarmWhite
      );
      pedestal.position.y = 0.81;
      mainShrine.add(pedestal);

      const terrace = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.05, 0.12, 1.05)),
        mat.wallWarmWhite
      );
      terrace.position.y = 1.54;
      mainShrine.add(terrace);

      const goldRim = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.1, 0.06, 1.1)),
        mat.goldStatue
      );
      goldRim.position.y = 1.62;
      mainShrine.add(goldRim);

      const house = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.58, 0.62, 0.58)),
        mat.wallWarmWhite
      );
      house.position.y = 1.96;
      mainShrine.add(house);

      const goldDoor = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.05, 0.36, 0.26)),
        mat.goldStatue
      );
      goldDoor.position.set(0.3, 1.9, 0);
      mainShrine.add(goldDoor);

      const roof1 = new THREE.Mesh(
        trackGeo(new THREE.ConeGeometry(0.56, 0.45, 4)),
        mat.wallWarmWhite
      );
      roof1.rotation.y = Math.PI / 4;
      roof1.position.y = 2.46;
      mainShrine.add(roof1);

      const spire = new THREE.Mesh(
        trackGeo(new THREE.ConeGeometry(0.14, 0.52, 6)),
        mat.goldStatue
      );
      spire.position.y = 2.92;
      mainShrine.add(spire);

      const lantern = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.1, 8, 8)),
        mat.lampBulb
      );
      lantern.position.set(0.42, 1.85, 0);
      mainShrine.add(lantern);

      shGroup.add(mainShrine);
    }

    // 2. Shorter 4-Pillar San Ta Yai Companion Shrine (North/right side in Photo 1, local z = -0.68)
    {
      const sideShrine = new THREE.Group();
      sideShrine.position.set(-0.22, 0.2, -0.68);

      const plinth = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.9, 0.14, 0.9)),
        mat.wallWarmWhite
      );
      plinth.position.y = 0.07;
      sideShrine.add(plinth);

      const postGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.065, 0.85, 6));
      [
        [-0.3, -0.3],
        [0.3, -0.3],
        [-0.3, 0.3],
        [0.3, 0.3],
      ].forEach(([px, pz]) => {
        const post = new THREE.Mesh(postGeo, mat.wallWarmWhite);
        post.position.set(px, 0.56, pz);
        sideShrine.add(post);
      });

      const deck = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.98, 0.1, 0.98)),
        mat.wallWarmWhite
      );
      deck.position.y = 1.02;
      sideShrine.add(deck);

      const trim = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.02, 0.05, 1.02)),
        mat.goldStatue
      );
      trim.position.y = 1.09;
      sideShrine.add(trim);

      const house = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.56, 0.48, 0.56)),
        mat.wallWarmWhite
      );
      house.position.y = 1.36;
      sideShrine.add(house);

      const roof = new THREE.Mesh(
        trackGeo(new THREE.ConeGeometry(0.52, 0.38, 4)),
        mat.wallWarmWhite
      );
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 1.78;
      sideShrine.add(roof);

      const finial = new THREE.Mesh(
        trackGeo(new THREE.ConeGeometry(0.09, 0.28, 6)),
        mat.goldStatue
      );
      finial.position.y = 2.08;
      sideShrine.add(finial);

      shGroup.add(sideShrine);
    }

    // Trimmed ornamental shrubs right behind & beside Spirit House (Photo 1)
    const shBushMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.86, flatShading: true })
    );
    [
      [-1.45, -0.95, 1.05],
      [-1.45, 0.85, 0.9],
    ].forEach(([bx, bz, sc]) => {
      const sb = new THREE.Mesh(
        trackGeo(new THREE.IcosahedronGeometry(0.68, 0)),
        shBushMat
      );
      sb.scale.set(sc, sc * 1.35, sc);
      sb.position.set(bx, 0.88 * sc, bz);
      shGroup.add(sb);
    });

    addShadow(shGroup);
    tagClickable(shGroup, 'spirit-house', clickables);
    root.add(shGroup);
  }

  // Building 1 (-17, 0, 7): Detailed East-to-West Floor 1 rooms, left-turning stairs + mid-landing restroom,
  // Floor 2 balconies on BOTH sides, 3-bay front parking awning (cut 1 left bay), back teacher garage + 4 coconut trees
  {
    const g = new THREE.Group();
    g.position.set(-17, 0, 7);
    addFootprintShadow(-17, 7, 25.6, 8.8);

    const w = 25.6;
    const d = 6.4;

    const plinth = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w + 0.8, 0.55, d + 0.8)),
      mat.plazaTile
    );
    plinth.position.set(0, 0.28, 0.35);
    g.add(plinth);

    // Upper Floor 2 Partitioned into 6 Distinct Classrooms (y = 3.55 .. 6.75)
    // Floor 2 Ceiling Slab + West/East Gable End Walls + Rear Windowed Wall + Interior Partitions
    const upperCeiling = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w, 0.16, d - 1.4)),
      mat.wallCream
    );
    upperCeiling.position.set(0, 6.67, -0.35);
    g.add(upperCeiling);

    [-w / 2 + 0.14, w / 2 - 0.14].forEach((ex) => {
      const endW = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.28, 3.12, d - 1.4)),
        mat.wallCream
      );
      endW.position.set(ex, 5.1, -0.35);
      g.add(endW);
    });

    // Rear North Exterior Wall with lower dado & upper lintel leaving window openings
    const rearLower = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w, 1.05, 0.22)),
      mat.wallCream
    );
    rearLower.position.set(0, 4.08, -2.75);
    g.add(rearLower);

    const rearHeader = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w, 0.65, 0.22)),
      mat.wallCream
    );
    rearHeader.position.set(0, 6.32, -2.75);
    g.add(rearHeader);

    // 5 Interior Classroom Partition Walls creating 6 separate rooms along X
    const b1PartXs = [-8.53, -4.27, 0, 4.27, 8.53];
    const partGeo = trackGeo(new THREE.BoxGeometry(0.2, 3.05, d - 1.55));
    const boardGeo = trackGeo(new THREE.BoxGeometry(0.06, 1.05, 2.35));
    const trayGeo = trackGeo(new THREE.BoxGeometry(0.12, 0.06, 2.35));
    b1PartXs.forEach((px) => {
      const part = new THREE.Mesh(partGeo, mat.wallWarmWhite);
      part.position.set(px, 5.1, -0.35);
      g.add(part);

      // Green chalkboard on the West face of each partition wall
      const board = new THREE.Mesh(boardGeo, mat.chalkboardGreen);
      board.position.set(px - 0.12, 5.1, -0.35);
      g.add(board);

      const tray = new THREE.Mesh(trayGeo, mat.woodWarm);
      tray.position.set(px - 0.15, 4.55, -0.35);
      g.add(tray);
    });

    // Eastmost room chalkboard on East outer wall
    const eastBoard = new THREE.Mesh(boardGeo, mat.chalkboardGreen);
    eastBoard.position.set(w / 2 - 0.3, 5.1, -0.35);
    g.add(eastBoard);

    // 6 Classroom Front Walls along Balcony (+2.05) with Doors, Room Plaques, Clear Windows & Shutters
    // Note: Westmost Floor 2 room (idx === 0) has its South front wall enclosed cleanly and its entrance door placed on the East partition wall facing East (+X)!
    const b1RoomCenters = [-10.67, -6.4, -2.13, 2.13, 6.4, 10.67];
    const roomW = 4.26;
    b1RoomCenters.forEach((rcx, idx) => {
      if (idx === 0) {
        // Westmost Floor 2 room: continuous enclosed South wall (dado + header + wide windows) & door on East partition (+X)
        const fLow = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(roomW - 0.16, 0.95, 0.18)),
          mat.wallCream
        );
        fLow.position.set(rcx, 4.05, 2.05);
        g.add(fLow);

        const fTop = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(roomW - 0.16, 0.58, 0.18)),
          mat.wallCream
        );
        fTop.position.set(rcx, 6.32, 2.05);
        g.add(fTop);

        const winGlass = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(3.75, 0.85, 0.1)),
          mat.windowClear
        );
        winGlass.position.set(rcx, 5.6, 2.05);
        g.add(winGlass);

        const woodShutter = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(3.75, 0.65, 0.13)),
          mat.woodWarm
        );
        woodShutter.position.set(rcx, 4.86, 2.05);
        g.add(woodShutter);

        [-1.25, -0.4, 0.45, 1.3].forEach((mx) => {
          const mull = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(0.08, 1.52, 0.18)),
            mat.whiteMetal
          );
          mull.position.set(rcx + mx, 5.28, 2.05);
          g.add(mull);
        });

        // Doorway on the East partition wall (x = -8.53, facing East +X toward corridor/stairs)
        const eastDoorFrame = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.22, 2.32, 1.12)),
          mat.whiteMetal
        );
        eastDoorFrame.position.set(-8.53, 4.72, 1.28);
        g.add(eastDoorFrame);

        const eastDoorLeaf = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.25, 2.12, 0.94)),
          mat.woodWarm
        );
        eastDoorLeaf.position.set(-8.53, 4.65, 1.28);
        g.add(eastDoorLeaf);

        const eastPlaque = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.08, 0.24, 0.55)),
          mat.wallBlueAccent
        );
        eastPlaque.position.set(-8.4, 6.08, 1.28);
        g.add(eastPlaque);
      } else {
        // Lower cream wall & header beam
        const fLow = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(2.75, 0.95, 0.18)),
          mat.wallCream
        );
        fLow.position.set(rcx + 0.52, 4.05, 2.05);
        g.add(fLow);

        const fTop = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(roomW - 0.16, 0.58, 0.18)),
          mat.wallCream
        );
        fTop.position.set(rcx, 6.32, 2.05);
        g.add(fTop);

        // Classroom Wooden Door + White Frame + Room Plaque
        const dFrame = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(1.12, 2.32, 0.2)),
          mat.whiteMetal
        );
        dFrame.position.set(rcx - 1.42, 4.72, 2.05);
        g.add(dFrame);

        const doorLeaf = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.94, 2.12, 0.23)),
          mat.woodWarm
        );
        doorLeaf.position.set(rcx - 1.42, 4.65, 2.05);
        g.add(doorLeaf);

        const plaque = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.55, 0.24, 0.08)),
          idx % 2 === 0 ? mat.wallBlueAccent : mat.trimTerracotta
        );
        plaque.position.set(rcx - 1.42, 6.12, 2.16);
        g.add(plaque);

        // Window Mullions + Lower Wood Shutters + Clear Upper Glass
        const winGlass = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(2.55, 0.85, 0.1)),
          mat.windowClear
        );
        winGlass.position.set(rcx + 0.52, 5.6, 2.05);
        g.add(winGlass);

        const woodShutter = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(2.55, 0.65, 0.13)),
          mat.woodWarm
        );
        woodShutter.position.set(rcx + 0.52, 4.86, 2.05);
        g.add(woodShutter);

        [-0.25, 0.52, 1.3].forEach((mx) => {
          const mull = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(0.08, 1.52, 0.18)),
            mat.whiteMetal
          );
          mull.position.set(rcx + mx, 5.28, 2.05);
          g.add(mull);
        });
      }

      // Interior Classroom Ceiling Light & Fan Hub + Extra Desk/Chair Rows for Unoccupied Rooms
      const cLight = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.4, 0.08, 0.24)),
        mat.porchGlow
      );
      cLight.position.set(rcx, 6.52, -0.35);
      g.add(cLight);

      const fanHub = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.18, 6)),
        mat.whiteMetal
      );
      fanHub.position.set(rcx, 6.45, 0.3);
      g.add(fanHub);

      if (idx === 0 || idx === 2) {
        const deskG = trackGeo(new THREE.BoxGeometry(0.65, 0.06, 0.45));
        const legG = trackGeo(new THREE.BoxGeometry(0.5, 0.48, 0.35));
        [-0.8, 0.35].forEach((dx) => {
          [-0.65, 0.65].forEach((dz) => {
            const dl = new THREE.Mesh(legG, mat.steelDark);
            dl.position.set(rcx + dx, 3.88, -0.35 + dz);
            g.add(dl);
            const dt = new THREE.Mesh(deskG, mat.woodWarm);
            dt.position.set(rcx + dx, 4.14, -0.35 + dz);
            g.add(dt);
          });
        });
      }
    });

    // Exterior Rain Downpipes on Front Corners
    [-w / 2 + 0.22, w / 2 - 0.22].forEach((px) => {
      const pipe = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 6.1, 6)),
        mat.whiteMetal
      );
      pipe.position.set(px, 3.6, 3.45);
      g.add(pipe);
    });

    // Floor 2 Balcony on South (+Z) Front Side with white/cream perforated block railings;
    // North (-Z) rear side facing Building 2 has NO pillars and ONLY a slim protruding floor slab!
    const latticePostGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.52, 0.14));
    {
      const balcFloor = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(w, 0.22, 1.45)),
        mat.wallWarmWhite
      );
      balcFloor.position.set(0, 3.55, 2.75);
      g.add(balcFloor);

      const railZ = 3.4;
      const botBand = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(w - 0.3, 0.22, 0.16)),
        mat.wallWarmWhite
      );
      botBand.position.set(0, 3.76, railZ);
      g.add(botBand);

      const topCap = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(w - 0.3, 0.12, 0.2)),
        mat.wallWarmWhite
      );
      topCap.position.set(0, 4.44, railZ);
      g.add(topCap);

      for (let lx = -12.3; lx <= 12.3; lx += 0.65) {
        const block = new THREE.Mesh(latticePostGeo, mat.wallWarmWhite);
        block.position.set(lx, 4.12, railZ);
        g.add(block);
      }

      // Slim cantilevered rear slab protruding slightly toward Building 2 (no pillars, no railing)
      const rearLedge = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(w, 0.2, 0.68)),
        mat.wallWarmWhite
      );
      rearLedge.position.set(0, 3.55, -3.12);
      g.add(rearLedge);
    }

    // Continuous Terracotta-Red Floor 1 Front Eave Fascia Band (กันสาดหน้าอาคารสีแดงอิฐ)
    const redFascia = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w + 0.2, 0.24, 1.05)),
      mat.roofRedTile
    );
    redFascia.position.set(0, 3.36, 2.72);
    redFascia.rotation.x = 0.14;
    g.add(redFascia);

    // Front Perimeter Columns ONLY (North side facing Building 2 has no columns)
    const colGeo = trackGeo(new THREE.BoxGeometry(0.36, 6.2, 0.36));
    for (let cx = -11.8; cx <= 11.8; cx += 4.72) {
      const colF = new THREE.Mesh(colGeo, mat.wallWarmWhite);
      colF.position.set(cx, 3.65, 3.32);
      g.add(colF);
    }

    // Floor 1 Room Segments (East to West: +12.8 to -12.8):
    // 1. Academic Affairs (+8.6..+12.8) with projecting BLUE Gable Porch + Welcome Sign Corner!
    const acadWall = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(4.2, 3.0, 4.8)),
      mat.wallCream
    );
    acadWall.position.set(10.7, 2.05, -0.35);
    g.add(acadWall);

    // Projecting Blue Gable Entrance Canopy (มุขกันสาดทรงจั่วสีน้ำเงิน)
    {
      const porchSlab = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(3.8, 0.36, 2.5)),
        mat.plazaTile
      );
      porchSlab.position.set(10.7, 0.18, 3.35);
      g.add(porchSlab);

      const porchStep = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(3.8, 0.14, 2.2)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.7 }))
      );
      porchStep.position.set(10.7, 0.39, 3.35);
      g.add(porchStep);

      const pColGeo = trackGeo(new THREE.CylinderGeometry(0.09, 0.1, 2.4, 8));
      [
        [9.0, 4.35],
        [12.4, 4.35],
      ].forEach(([px, pz]) => {
        const pc = new THREE.Mesh(pColGeo, mat.wallWarmWhite);
        pc.position.set(px, 1.6, pz);
        g.add(pc);
      });

      const bluePorchRoof = createGableRoof(2.8, 4.2, 0.95, mat.roofBlue, mat.wallWarmWhite);
      bluePorchRoof.rotation.y = Math.PI / 2;
      bluePorchRoof.position.set(10.7, 2.8, 3.45);
      g.add(bluePorchRoof);
    }

    // Push opaque glass double door + opaque window on Academic Affairs
    const acadDoorFrame = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.65, 2.15, 0.14)),
      mat.whiteMetal
    );
    acadDoorFrame.position.set(10.1, 1.62, 2.08);
    g.add(acadDoorFrame);
    const acadDoorGlass = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.45, 1.98, 0.17)),
      mat.windowOpaque
    );
    acadDoorGlass.position.set(10.1, 1.62, 2.08);
    g.add(acadDoorGlass);
    [-0.14, 0.14].forEach((hx) => {
      const hBar = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.05, 0.6, 0.08)),
        mat.whiteMetal
      );
      hBar.position.set(10.1 + hx, 1.5, 2.2);
      g.add(hBar);
    });
    const acadWin = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.3, 1.2, 0.14)),
      mat.windowOpaque
    );
    acadWin.position.set(11.8, 2.0, 2.08);
    g.add(acadWin);

    // East Corner Terracotta-Red Welcome Sign ("ที่นี่ โรงเรียนโคกสะอาดวิทยาคม WELCOME")
    {
      const wel = new THREE.Group();
      wel.position.set(13.2, 0, 4.75);
      wel.rotation.y = 0.25;

      const signBoard = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(2.1, 1.45, 0.12)),
        mat.roofRedTile
      );
      signBoard.position.y = 1.05;
      wel.add(signBoard);

      const signRoofPeak = new THREE.Mesh(
        trackGeo(new THREE.ConeGeometry(1.22, 0.55, 4)),
        mat.roofRedTile
      );
      signRoofPeak.rotation.y = Math.PI / 4;
      signRoofPeak.scale.set(1.2, 1, 0.12);
      signRoofPeak.position.y = 1.98;
      wel.add(signRoofPeak);

      const textStrip = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.75, 0.24, 0.14)),
        mat.wallWarmWhite
      );
      textStrip.position.y = 0.72;
      wel.add(textStrip);

      const sBushMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85, flatShading: true })
      );
      [-1.05, 1.05].forEach((bx) => {
        const sb = new THREE.Mesh(
          trackGeo(new THREE.IcosahedronGeometry(0.48, 0)),
          sBushMat
        );
        sb.scale.set(0.85, 1.4, 0.85);
        sb.position.set(bx, 0.65, 0.12);
        wel.add(sb);
      });

      // Cute orange-slice seats in front of Welcome sign
      const orangeSeatMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.6 })
      );
      [-0.45, 0.45].forEach((ox) => {
        const seat = new THREE.Mesh(
          trackGeo(new THREE.SphereGeometry(0.24, 8, 6)),
          orangeSeatMat
        );
        seat.scale.set(1, 0.65, 1);
        seat.position.set(ox, 0.18, 0.52);
        wel.add(seat);
      });

      g.add(wel);
    }

    // 2. Through-Corridor (+5.8..+8.6): OPEN straight through from South to North!
    const corrLight = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.2, 0.12, 2.8)),
      mat.porchGlow
    );
    corrLight.position.set(7.2, 3.4, -0.35);
    g.add(corrLight);

    // 3. Audio-Visual Room (+1.6..+5.8, immediately LEFT of corridor): Opaque glass door & opaque windows!
    const avWall = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(4.2, 3.0, 4.8)),
      mat.wallCream
    );
    avWall.position.set(3.7, 2.05, -0.35);
    g.add(avWall);
    // Side opaque glass door entering from the left side of the through-corridor
    const avSideDoor = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.14, 2.1, 1.4)),
      mat.windowOpaque
    );
    avSideDoor.position.set(5.82, 1.6, 0.4);
    g.add(avSideDoor);
    // Front opaque glass door + opaque windows
    const avFrontDoor = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.25, 2.1, 0.15)),
      mat.windowOpaque
    );
    avFrontDoor.position.set(4.7, 1.6, 2.08);
    g.add(avFrontDoor);
    const avWin = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.1, 1.35, 0.15)),
      mat.windowOpaque
    );
    avWin.position.set(2.75, 2.05, 2.08);
    g.add(avWin);

    // Raised cream facade panel & circular vent accent matching middle stairwell profile in photo
    const midAccentWall = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.2, 1.15, 0.2)),
      mat.wallWarmWhite
    );
    midAccentWall.position.set(3.2, 4.95, 3.35);
    g.add(midAccentWall);
    const roundVent = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.24, 12)),
      mat.steelDark
    );
    roundVent.rotation.x = Math.PI / 2;
    roundVent.position.set(4.1, 4.95, 3.37);
    g.add(roundVent);

    // 4. General Administration Office (-3.6..+1.6): Sliding Clear Glass Door + Long Marble Bench opposite!
    const genWall = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(5.2, 3.0, 4.8)),
      mat.wallCream
    );
    genWall.position.set(-1.0, 2.05, -0.35);
    g.add(genWall);
    const slideFrame = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.2, 2.15, 0.14)),
      mat.whiteMetal
    );
    slideFrame.position.set(-0.4, 1.62, 2.08);
    g.add(slideFrame);
    const slideGlassL = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.95, 1.95, 0.17)),
      mat.windowClear
    );
    slideGlassL.position.set(-0.88, 1.62, 2.1);
    g.add(slideGlassL);
    const slideGlassR = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.95, 1.95, 0.17)),
      mat.windowClear
    );
    slideGlassR.position.set(0.08, 1.62, 2.07);
    g.add(slideGlassR);
    const genWin = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.65, 1.3, 0.14)),
      mat.windowGlow
    );
    genWin.position.set(-2.5, 2.05, 2.08);
    g.add(genWin);

    // Long Marble Bench opposite General Admin sliding glass door
    const marbleBench = new THREE.Group();
    marbleBench.position.set(-0.4, 0.55, 3.72);
    const benchTop = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.6, 0.12, 0.62)),
      mat.marbleLight
    );
    benchTop.position.y = 0.44;
    marbleBench.add(benchTop);
    [-0.9, 0.9].forEach((bx) => {
      const leg = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.28, 0.42, 0.52)),
        mat.marbleLight
      );
      leg.position.set(bx, 0.21, 0);
      marbleBench.add(leg);
    });
    g.add(marbleBench);

    // 5. Left-Turning Stairwell (-7.4..-3.6) MOVED RIGHT BEFORE INFIRMARY + Mid-Landing Restroom!
    // Lower flight starts on East (-4.5) climbing North, turns LEFT at landing (-5.5, -1.7), climbs South to Floor 2!
    for (let s = 0; s < 5; s++) {
      const stepLow = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.3, 0.28, 0.55)),
        mat.trimTerracotta
      );
      stepLow.position.set(-4.55, 0.68 + s * 0.29, 1.5 - s * 0.6);
      g.add(stepLow);

      const stepHigh = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.3, 0.28, 0.55)),
        mat.trimTerracotta
      );
      stepHigh.position.set(-6.25, 2.15 + s * 0.29, -1.0 + s * 0.6);
      g.add(stepHigh);
    }
    const midLanding = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.2, 0.24, 1.2)),
      mat.plazaTile
    );
    midLanding.position.set(-5.4, 1.98, -1.7);
    g.add(midLanding);

    // Mid-Landing Restroom tucked neatly between floors
    const midRestroom = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.8, 1.65, 1.0)),
      mat.wallWarmWhite
    );
    midRestroom.position.set(-5.4, 2.85, -2.35);
    g.add(midRestroom);
    const midMale = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.65, 1.2, 0.1)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.6 }))
    );
    midMale.position.set(-5.95, 2.7, -1.82);
    g.add(midMale);
    const midFemale = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.65, 1.2, 0.1)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.6 }))
    );
    midFemale.position.set(-4.85, 2.7, -1.82);
    g.add(midFemale);

    // 6. Infirmary / First-Aid Room (-12.8..-7.4): Ends West end of Building 1, Entrance Door faces EAST (+X)!
    const infWall = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(5.4, 3.0, 4.8)),
      mat.wallWarmWhite
    );
    infWall.position.set(-10.1, 2.05, -0.35);
    g.add(infWall);
    // East-facing entrance door opening toward the stairwell/corridor lobby!
    const infEastDoorFrame = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.14, 2.15, 1.25)),
      mat.whiteMetal
    );
    infEastDoorFrame.position.set(-7.38, 1.62, 0.65);
    g.add(infEastDoorFrame);
    const infEastDoor = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.17, 2.0, 1.08)),
      mat.woodWarm
    );
    infEastDoor.position.set(-7.38, 1.6, 0.65);
    g.add(infEastDoor);

    // South windows on Infirmary (no South door since entrance faces East!)
    const infWin1 = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.75, 1.3, 0.14)),
      mat.windowGlow
    );
    infWin1.position.set(-8.9, 2.05, 2.08);
    g.add(infWin1);
    const infWin2 = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.75, 1.3, 0.14)),
      mat.windowGlow
    );
    infWin2.position.set(-11.3, 2.05, 2.08);
    g.add(infWin2);

    // Red Medical Cross Plaque visible on South wall & beside East entrance
    const crossBoard = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.65, 0.65, 0.1)),
      mat.whiteMetal
    );
    crossBoard.position.set(-8.05, 2.95, 2.12);
    g.add(crossBoard);
    const crossH = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.42, 0.14, 0.12)),
      mat.medicalRed
    );
    crossH.position.set(-8.05, 2.95, 2.14);
    g.add(crossH);
    const crossV = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.14, 0.42, 0.12)),
      mat.medicalRed
    );
    crossV.position.set(-8.05, 2.95, 2.14);
    g.add(crossV);

    // Rear Floor 2 Windows & Front Corridor Porch Lights across Building 1
    const winGeo = trackGeo(new THREE.BoxGeometry(1.85, 0.72, 0.12));
    for (let wx = -10.5; wx <= 10.5; wx += 3.0) {
      const wb2 = new THREE.Mesh(winGeo, mat.windowGlow);
      wb2.position.set(wx, 5.2, -2.75);
      g.add(wb2);

      const porchLight = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.9, 0.12, 0.3)),
        mat.porchGlow
      );
      porchLight.position.set(wx, 3.22, 2.8);
      g.add(porchLight);
    }

    // Front (South) Steel-Post Parking Awning — CUT 1 BAY ON LEFT (spans local x = -6.2 .. +5.8), TERRACOTTA-RED ROOF!
    {
      const awningSlab = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(12.2, 0.12, 3.1)),
        mat.plazaTile
      );
      awningSlab.position.set(-0.2, 0.06, 5.2);
      g.add(awningSlab);

      const steelPostGeo = trackGeo(new THREE.CylinderGeometry(0.09, 0.09, 2.75, 6));
      for (let px = -5.8; px <= 5.4; px += 3.73) {
        const sp = new THREE.Mesh(steelPostGeo, mat.steelDark);
        sp.position.set(px, 1.4, 6.5);
        g.add(sp);
      }

      const awningRoof = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(12.6, 0.14, 3.45)),
        mat.roofRedTile
      );
      awningRoof.position.set(-0.2, 2.82, 5.05);
      awningRoof.rotation.x = 0.09;
      g.add(awningRoof);

      // Parked vehicles in the 3 remaining bays (including silver/white pickup matching photo)
      [0xf8fafc, 0xcbd5e1, 0x38bdf8].forEach((col, i) => {
        const car = new THREE.Group();
        car.position.set(-4.0 + i * 3.8, 0.12, 5.2);
        const carM = trackMat(
          new THREE.MeshStandardMaterial({ color: col, roughness: 0.35, metalness: 0.25 })
        );
        const bodyCar = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(2.0, 0.5, 1.2)),
          carM
        );
        bodyCar.position.y = 0.35;
        car.add(bodyCar);
        const cab = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(1.1, 0.42, 1.0)),
          mat.windowGlow
        );
        cab.position.set(0, 0.74, 0);
        car.add(cab);
        g.add(car);
      });
    }

    // Back (North) Teacher Parking Awning on the Restroom Side (local x = -12.6 .. -4.4)
    {
      const backSlab = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(8.4, 0.12, 2.5)),
        mat.plazaTile
      );
      backSlab.position.set(-8.5, 0.06, -4.6);
      g.add(backSlab);

      const postG = trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 2.55, 6));
      for (let px = -12.2; px <= -4.8; px += 3.7) {
        const p = new THREE.Mesh(postG, mat.steelDark);
        p.position.set(px, 1.3, -5.65);
        g.add(p);
      }

      const backRoof = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(8.8, 0.14, 2.75)),
        mat.roofRedTile
      );
      backRoof.position.set(-8.5, 2.65, -4.5);
      backRoof.rotation.x = -0.09;
      g.add(backRoof);

      [0xe2e8f0, 0xfb7185].forEach((col, i) => {
        const car = new THREE.Group();
        car.position.set(-10.5 + i * 3.8, 0.12, -4.65);
        const carM = trackMat(
          new THREE.MeshStandardMaterial({ color: col, roughness: 0.35, metalness: 0.25 })
        );
        const bodyCar = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(2.0, 0.48, 1.15)),
          carM
        );
        bodyCar.position.y = 0.34;
        car.add(bodyCar);
        const cab = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(1.1, 0.4, 0.95)),
          mat.windowGlow
        );
        cab.position.set(0, 0.7, 0);
        car.add(cab);
        g.add(car);
      });
    }

    const roof = createGableRoof(w + 0.6, d + 1.4, 2.4, mat.roofDarkGrey, mat.wallCream);
    roof.position.set(0, 6.75, -0.35);
    g.add(roof);

    addShadow(g);
    tagClickable(g, 'building-1', clickables);
    root.add(g);
  }

  // 4 Coconut Trees behind Building 1 from Back Teacher Garage to the Through-Corridor!
  {
    const coconutLeafMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.82, flatShading: true })
    );
    const coconutNutMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 })
    );
    [
      [-20.2, 1.68, 1.22, 0.3],
      [-17.2, 1.68, 1.32, -0.4],
      [-14.2, 1.68, 1.18, 0.5],
      [-11.9, 1.68, 1.28, -0.2],
    ].forEach(([cx, cz, sc, lean]) => {
      const palm = buildCoconutTree(
        cx,
        cz,
        sc,
        lean,
        trackGeo,
        mat.trunkBark,
        coconutLeafMat,
        coconutNutMat
      );
      addShadow(palm);
      root.add(palm);
    });
  }

  // Building 2 (-17, 0, -7): East-West Landings (East Left-Turning, West Right-Turning), Mid-Landing Restrooms, Brown Wood Balcony, Open West Through-Corridor
  {
    const g = new THREE.Group();
    g.position.set(-17, 0, -7);
    addFootprintShadow(-17, -7, 25.6, 7);

    const w = 25.6;
    const d = 6.4;

    const plinth = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w + 0.8, 0.55, d + 0.8)),
      mat.plazaTile
    );
    plinth.position.y = 0.28;
    g.add(plinth);

    // Floor 1 Main Classrooms Block from local x = -7.0 .. +8.6 (keeps West through-corridor -9.6..-7.0 and both E/W stairwells open!)
    const floor1Body = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(15.6, 3.0, d - 1.2)),
      mat.wallYellowSoft
    );
    floor1Body.position.set(0.8, 2.05, -0.5);
    g.add(floor1Body);

    // Warm overhead light inside the open West ground through-corridor (local x = -8.3 -> world x = -25.3)
    const b2CorrLight = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.1, 0.12, 2.6)),
      mat.porchGlow
    );
    b2CorrLight.position.set(-8.3, 3.4, -0.3);
    g.add(b2CorrLight);

    // Floor 2 Partitioned into 6 Distinct Classrooms (supported over the West open passage & stairwells!)
    const b2Ceiling = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w, 0.16, d - 1.2)),
      mat.wallYellowSoft
    );
    b2Ceiling.position.set(0, 6.67, -0.5);
    g.add(b2Ceiling);

    [-w / 2 + 0.14, w / 2 - 0.14].forEach((ex) => {
      const endW = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.28, 3.12, d - 1.2)),
        mat.wallYellowSoft
      );
      endW.position.set(ex, 5.1, -0.5);
      g.add(endW);
    });

    const b2RearLower = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w, 1.05, 0.22)),
      mat.wallYellowSoft
    );
    b2RearLower.position.set(0, 4.08, -3.0);
    g.add(b2RearLower);

    const b2RearHeader = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w, 0.65, 0.22)),
      mat.wallYellowSoft
    );
    b2RearHeader.position.set(0, 6.32, -3.0);
    g.add(b2RearHeader);

    const b2PartXs = [-8.53, -4.27, 0, 4.27, 8.53];
    const b2PartGeo = trackGeo(new THREE.BoxGeometry(0.2, 3.05, d - 1.35));
    const b2BoardGeo = trackGeo(new THREE.BoxGeometry(0.06, 1.05, 2.35));
    b2PartXs.forEach((px) => {
      const part = new THREE.Mesh(b2PartGeo, mat.wallWarmWhite);
      part.position.set(px, 5.1, -0.5);
      g.add(part);

      const board = new THREE.Mesh(b2BoardGeo, mat.chalkboardGreen);
      board.position.set(px - 0.12, 5.1, -0.5);
      g.add(board);
    });

    const b2EastBoard = new THREE.Mesh(b2BoardGeo, mat.chalkboardGreen);
    b2EastBoard.position.set(w / 2 - 0.3, 5.1, -0.5);
    g.add(b2EastBoard);

    const b2RoomCenters = [-10.67, -6.4, -2.13, 2.13, 6.4, 10.67];
    b2RoomCenters.forEach((rcx, idx) => {
      const fLow = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(2.75, 0.95, 0.18)),
        mat.wallYellowSoft
      );
      fLow.position.set(rcx + 0.52, 4.05, 2.02);
      g.add(fLow);

      const fTop = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(4.1, 0.58, 0.18)),
        mat.wallYellowSoft
      );
      fTop.position.set(rcx, 6.32, 2.02);
      g.add(fTop);

      const dFrame = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.12, 2.32, 0.2)),
        mat.whiteMetal
      );
      dFrame.position.set(rcx - 1.42, 4.72, 2.02);
      g.add(dFrame);

      const doorLeaf = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.94, 2.12, 0.23)),
        mat.woodWarm
      );
      doorLeaf.position.set(rcx - 1.42, 4.65, 2.02);
      g.add(doorLeaf);

      const plaque = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.55, 0.24, 0.08)),
        idx % 2 === 0 ? mat.wallBlueAccent : mat.trimTerracotta
      );
      plaque.position.set(rcx - 1.42, 6.12, 2.14);
      g.add(plaque);

      const winGlass = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(2.55, 1.3, 0.1)),
        mat.windowClear
      );
      winGlass.position.set(rcx + 0.52, 5.28, 2.02);
      g.add(winGlass);

      [-0.25, 0.52, 1.3].forEach((mx) => {
        const mull = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.08, 1.38, 0.18)),
          mat.whiteMetal
        );
        mull.position.set(rcx + mx, 5.28, 2.02);
        g.add(mull);
      });

      const cLight = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.4, 0.08, 0.24)),
        mat.porchGlow
      );
      cLight.position.set(rcx, 6.52, -0.5);
      g.add(cLight);

      if (idx === 0 || idx === 2 || idx === 5) {
        const deskG = trackGeo(new THREE.BoxGeometry(0.65, 0.06, 0.45));
        const legG = trackGeo(new THREE.BoxGeometry(0.5, 0.48, 0.35));
        [-0.8, 0.35].forEach((dx) => {
          [-0.65, 0.65].forEach((dz) => {
            const dl = new THREE.Mesh(legG, mat.steelDark);
            dl.position.set(rcx + dx, 3.88, -0.5 + dz);
            g.add(dl);
            const dt = new THREE.Mesh(deskG, mat.woodWarm);
            dt.position.set(rcx + dx, 4.14, -0.5 + dz);
            g.add(dt);
          });
        });
      }
    });

    // Floor 2 Balcony & Warm Brown Wood Railing (ระเบียงไม้สีน้ำตาล)
    const balcFloor = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w, 0.24, 1.65)),
      mat.wallWarmWhite
    );
    balcFloor.position.set(0, 3.55, 2.65);
    g.add(balcFloor);

    const balcWoodFascia = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w + 0.06, 0.26, 0.12)),
      mat.woodWarm
    );
    balcWoodFascia.position.set(0, 3.56, 3.45);
    g.add(balcWoodFascia);

    // Wooden railing: top handrail, bottom rail, mid rail & wooden vertical balusters
    const woodTopRail = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w - 0.1, 0.12, 0.16)),
      mat.woodWarm
    );
    woodTopRail.position.set(0, 4.48, 3.38);
    g.add(woodTopRail);

    const woodMidRail = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w - 0.1, 0.08, 0.12)),
      mat.woodWarm
    );
    woodMidRail.position.set(0, 4.06, 3.38);
    g.add(woodMidRail);

    const woodBotRail = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w - 0.1, 0.1, 0.14)),
      mat.woodWarm
    );
    woodBotRail.position.set(0, 3.72, 3.38);
    g.add(woodBotRail);

    const balusterGeo = trackGeo(new THREE.BoxGeometry(0.09, 0.78, 0.09));
    for (let bx = -12.5; bx <= 12.5; bx += 0.55) {
      const bal = new THREE.Mesh(balusterGeo, mat.woodWarm);
      bal.position.set(bx, 4.08, 3.38);
      g.add(bal);
    }

    // Side wooden return railings on Floor 2 East & West ends
    [-12.75, 12.75].forEach((rx) => {
      const sideTop = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.14, 0.12, 1.6)),
        mat.woodWarm
      );
      sideTop.position.set(rx, 4.48, 2.62);
      g.add(sideTop);
      const sideBot = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.12, 0.1, 1.6)),
        mat.woodWarm
      );
      sideBot.position.set(rx, 3.72, 2.62);
      g.add(sideBot);
      for (let rz = 2.0; rz <= 3.2; rz += 0.4) {
        const sb = new THREE.Mesh(balusterGeo, mat.woodWarm);
        sb.position.set(rx, 4.08, rz);
        g.add(sb);
      }
    });

    const colGeo = trackGeo(new THREE.BoxGeometry(0.38, 6.2, 0.38));
    for (let cx = -11.8; cx <= 11.8; cx += 4.72) {
      const col = new THREE.Mesh(colGeo, mat.wallWarmWhite);
      col.position.set(cx, 3.65, 3.3);
      g.add(col);
    }

    // East & West Staircases oriented East-West (landings face East and West):
    // - East (+1 side): climbs East (+X) on front/South, reaches East landing, turns LEFT (วนซ้ายขึ้นบน) climbing West (-X) to Floor 2!
    // - West (-1 side): climbs West (-X) on front/South, reaches West landing, turns RIGHT (วนขวาขึ้นบน) climbing East (+X) to Floor 2!
    // Both have Mid-Landing Restrooms (ห้องน้ำระหว่างชั้น)!
    ([1, -1] as const).forEach((dir) => {
      const innerStartX = dir * 9.85;
      for (let s = 0; s < 5; s++) {
        // Lower flight along South (z=+1.1) climbing outward toward East (+1) or West (-1) landing
        const sLow = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.46, 0.26, 1.15)),
          mat.trimTerracotta
        );
        sLow.position.set(innerStartX + dir * (s * 0.48), 0.68 + s * 0.27, 1.1);
        g.add(sLow);

        // Upper flight along North (z=-0.85) returning inward up to Floor 2
        const sHigh = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.46, 0.26, 1.15)),
          mat.trimTerracotta
        );
        sHigh.position.set(innerStartX + dir * ((4 - s) * 0.48), 2.12 + s * 0.27, -0.85);
        g.add(sHigh);
      }

      // Outer mid-landing platform facing East (+X) or West (-X)
      const landing = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.15, 0.22, 3.1)),
        mat.plazaTile
      );
      landing.position.set(dir * 12.45, 1.98, 0.12);
      g.add(landing);

      // Wooden stair guardrails along inner & outer stair edges
      const stairRail = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(2.3, 0.08, 0.08)),
        mat.woodWarm
      );
      stairRail.position.set(dir * 10.9, 1.65, 1.68);
      stairRail.rotation.z = dir * 0.52;
      g.add(stairRail);

      // Mid-Landing Restroom (ห้องน้ำระหว่างชั้น) tucked neatly onto outer landing bay
      const restBox = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.0, 1.65, 2.6)),
        mat.wallWarmWhite
      );
      restBox.position.set(dir * 13.35, 2.86, 0.12);
      g.add(restBox);

      const restRoof = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.2, 0.14, 2.85)),
        mat.roofGrey
      );
      restRoof.position.set(dir * 13.4, 3.74, 0.12);
      restRoof.rotation.z = -dir * 0.15;
      g.add(restRoof);

      const restMale = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.08, 1.15, 0.65)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.6 }))
      );
      restMale.position.set(dir * 12.82, 2.66, 0.65);
      g.add(restMale);

      const restFemale = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.08, 1.15, 0.65)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.6 }))
      );
      restFemale.position.set(dir * 12.82, 2.66, -0.4);
      g.add(restFemale);

      const restVent = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.1, 0.35, 1.5)),
        mat.windowGlow
      );
      restVent.position.set(dir * 13.84, 3.3, 0.12);
      g.add(restVent);
    });

    // Clear Classroom Windows on Floor 1 (central classrooms) & Rear Floor 2
    const winGeo = trackGeo(new THREE.BoxGeometry(1.75, 1.35, 0.12));
    for (let wx = -5.25; wx <= 6.75; wx += 3.0) {
      const wf1 = new THREE.Mesh(winGeo, mat.windowClear);
      wf1.position.set(wx, 2.1, 2.15);
      g.add(wf1);
      const wb1 = new THREE.Mesh(winGeo, mat.windowGlow);
      wb1.position.set(wx, 2.1, -3.12);
      g.add(wb1);
    }
    for (let wx = -10.5; wx <= 10.5; wx += 3.0) {
      const wb2 = new THREE.Mesh(winGeo, mat.windowGlow);
      wb2.position.set(wx, 5.15, -3.02);
      g.add(wb2);

      const porchLight = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.9, 0.12, 0.3)),
        mat.porchGlow
      );
      porchLight.position.set(wx, 3.38, 2.8);
      g.add(porchLight);
    }

    const roof = createGableRoof(w + 0.6, d + 1.1, 2.4, mat.roofGrey, mat.wallCream);
    roof.position.set(0, 6.75, 0.15);
    g.add(roof);

    addShadow(g);
    tagClickable(g, 'building-2', clickables);
    root.add(g);
  }

  // Teacher Garage (6.5, 0, 7) — Rotated to face West (-X) toward the central spine road
  {
    const tg = new THREE.Group();
    tg.position.set(6.5, 0, 7);
    tg.rotation.y = -Math.PI / 2;
    addFootprintShadow(6.5, 7, 5.6, 6.6);

    const slab = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(6.4, 0.16, 5.4)),
      mat.plazaTile
    );
    slab.position.y = 0.08;
    tg.add(slab);

    const postGeo = trackGeo(new THREE.CylinderGeometry(0.1, 0.1, 2.7, 6));
    [
      [-2.9, -2.4],
      [0, -2.4],
      [2.9, -2.4],
      [-2.9, 2.4],
      [0, 2.4],
      [2.9, 2.4],
    ].forEach(([px, pz]) => {
      const p = new THREE.Mesh(postGeo, mat.steelDark);
      p.position.set(px, 1.4, pz);
      tg.add(p);
    });

    const roof = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(6.8, 0.22, 5.8)),
      mat.roofRedTile
    );
    roof.position.set(0, 2.85, 0);
    roof.rotation.x = 0.08;
    tg.add(roof);

    const carColors = [0xf8fafc, 0x38bdf8, 0xfb7185];
    carColors.forEach((col, i) => {
      const car = new THREE.Group();
      car.position.set(-1.9 + i * 1.9, 0.16, 0.1);
      const carM = trackMat(
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.3, metalness: 0.25 })
      );
      const chassis = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.25, 0.52, 2.4)),
        carM
      );
      chassis.position.y = 0.36;
      car.add(chassis);
      const cabin = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.05, 0.45, 1.25)),
        mat.windowGlow
      );
      cabin.position.set(0, 0.78, -0.1);
      car.add(cabin);
      const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.18, 8));
      wheelGeo.rotateZ(Math.PI / 2);
      [
        [-0.6, 0.75],
        [0.6, 0.75],
        [-0.6, -0.75],
        [0.6, -0.75],
      ].forEach(([wx, wz]) => {
        const w = new THREE.Mesh(wheelGeo, mat.steelDark);
        w.position.set(wx, 0.22, wz);
        car.add(w);
      });
      tg.add(car);
    });

    addShadow(tg);
    tagClickable(tg, 'teacher-garage', clickables);
    root.add(tg);
  }

  // ════════════════════════════════════════════════════════════════
  // 4. WEST ZONE: 2-STORY CANTEEN (STAIRS BOTH ENDS), RESTROOMS,
  //    BUILDING 1 MULTIPURPOSE + MOTORCYCLE PARKING CAGE,
  //    BUILDING 2 MULTIPURPOSE, GIANT RAIN TREE, ALIGNED 3 TEACHER HOUSES
  // ════════════════════════════════════════════════════════════════
  // Canteen (-37, 0, 21): Designed from reference photo (cream hall, gable louver vents,
  // upper continuous transom grille, aluminum sliding windows, 4 rainwater tanks on West,
  // and central staircase on East side facing the road!)
  {
    const ct = new THREE.Group();
    ct.position.set(-37, 0, 21);
    addFootprintShadow(-37, 21, 7.5, 17);

    const cW = 7.0;
    const cL = 15.6;
    const plinthH = 0.75;
    const wallH = 3.25;

    // Raised concrete plinth terrace
    const plinth = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(cW + 0.5, plinthH, cL + 0.4)),
      mat.plazaTile
    );
    plinth.position.y = plinthH / 2;
    ct.add(plinth);

    // Central East Entrance Staircase (ตรงกลางด้านทิศตะวันออก)
    for (let s = 0; s < 4; s++) {
      const step = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.46, 0.18, 3.6)),
        mat.trimTerracotta
      );
      step.position.set(cW / 2 + 0.95 - s * 0.28, 0.09 + s * 0.18, 0);
      ct.add(step);
    }
    [-1.75, 1.75].forEach((rz) => {
      const hr = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.25, 0.07, 0.07)),
        mat.steelDark
      );
      hr.position.set(cW / 2 + 0.55, 0.96, rz);
      hr.rotation.z = -0.52;
      ct.add(hr);

      const postLow = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.07, 0.58, 0.07)),
        mat.steelDark
      );
      postLow.position.set(cW / 2 + 1.02, 0.42, rz);
      ct.add(postLow);

      const postHigh = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.07, 0.58, 0.07)),
        mat.steelDark
      );
      postHigh.position.set(cW / 2 + 0.08, 0.96, rz);
      ct.add(postHigh);
    });

    // Left (South, +cL/2) & Right (North, -cL/2) End Entrance Staircases + Doorways!
    [1, -1].forEach((endDir) => {
      const endZ = endDir * (cL / 2);
      // Left & right end wall wings leaving a crisp 2.6m central entrance doorway
      [-2.35, 2.35].forEach((wx) => {
        const wing = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(2.3, wallH, 0.32)),
          mat.wallCream
        );
        wing.position.set(wx, plinthH + wallH / 2, endDir * (cL / 2 - 0.16));
        ct.add(wing);
      });
      const lintel = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(2.4, 0.95, 0.32)),
        mat.wallCream
      );
      lintel.position.set(0, plinthH + wallH - 0.47, endDir * (cL / 2 - 0.16));
      ct.add(lintel);

      // 4 Concrete/Terracotta steps ascending from outside into the end doorway
      for (let s = 0; s < 4; s++) {
        const endStep = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(2.6, 0.18, 0.44)),
          mat.trimTerracotta
        );
        endStep.position.set(0, 0.09 + s * 0.18, endZ + endDir * (0.95 - s * 0.26));
        ct.add(endStep);
      }

      // Dark tubular handrails + posts on both sides of the end staircase
      [-1.26, 1.26].forEach((rx) => {
        const rail = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.07, 0.07, 1.2)),
          mat.steelDark
        );
        rail.position.set(rx, 0.95, endZ + endDir * 0.52);
        rail.rotation.x = endDir * 0.52;
        ct.add(rail);

        const pLow = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.07, 0.58, 0.07)),
          mat.steelDark
        );
        pLow.position.set(rx, 0.42, endZ + endDir * 0.98);
        ct.add(pLow);

        const pHigh = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.07, 0.58, 0.07)),
          mat.steelDark
        );
        pHigh.position.set(rx, 0.95, endZ + endDir * 0.1);
        ct.add(pHigh);
      });
    });

    // West Wall (-X, photo exterior): lower solid wall + aluminum sliding windows + upper transom grille
    const westLower = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.28, 1.1, cL - 0.4)),
      mat.wallCream
    );
    westLower.position.set(-cW / 2 + 0.14, plinthH + 0.55, 0);
    ct.add(westLower);

    // East Wall (+X, courtyard side): left & right wings leaving wide central opening for East stairs!
    [-4.8, 4.8].forEach((wz) => {
      const eastWingLower = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.28, 1.0, 5.4)),
        mat.wallCream
      );
      eastWingLower.position.set(cW / 2 - 0.14, plinthH + 0.5, wz);
      ct.add(eastWingLower);
    });

    // Vertical Pilasters + Upper Wire-Mesh Vent Strip + Sliding Glass Windows along BOTH long sides
    const pilasterGeo = trackGeo(new THREE.BoxGeometry(0.36, wallH, 0.36));
    for (let bz = -7.6; bz <= 7.6; bz += 3.8) {
      [-cW / 2 + 0.15, cW / 2 - 0.15].forEach((bx) => {
        const pil = new THREE.Mesh(pilasterGeo, mat.wallWarmWhite);
        pil.position.set(bx, plinthH + wallH / 2, bz);
        ct.add(pil);
      });
    }

    // Upper continuous clerestory vent strip under eaves (West & East)
    [-1, 1].forEach((side) => {
      const ventBack = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.14, 0.72, cL - 0.5)),
        mat.porchGlow
      );
      ventBack.position.set(side * (cW / 2 - 0.2), plinthH + wallH - 0.38, 0);
      ct.add(ventBack);

      const ventMesh = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(cL - 0.5, 0.72)),
        mat.wireMeshFence
      );
      ventMesh.rotation.y = Math.PI / 2;
      ventMesh.position.set(side * (cW / 2 - 0.08), plinthH + wallH - 0.38, 0);
      ct.add(ventMesh);
    });

    // Aluminum-framed Sliding Glass Windows on West side & translucent open/glass bays on East side
    for (let bz = -5.7; bz <= 5.7; bz += 3.8) {
      const wFrame = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.14, 1.25, 3.2)),
        mat.whiteMetal
      );
      wFrame.position.set(-cW / 2 + 0.14, plinthH + 1.75, bz);
      ct.add(wFrame);

      const wGlass = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.18, 1.08, 3.0)),
        mat.windowGlow
      );
      wGlass.position.set(-cW / 2 + 0.14, plinthH + 1.75, bz);
      ct.add(wGlass);

      // East open/clear glass bays (skip center bay at bz=0 which is the entrance!)
      if (Math.abs(bz) > 1.0) {
        const eGlass = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.12, 1.35, 3.2)),
          mat.windowClear
        );
        eGlass.position.set(cW / 2 - 0.14, plinthH + 1.7, bz);
        ct.add(eGlass);
      }
    }

    // 4 Cylindrical Concrete Rainwater Tanks + Gutter Downspout on West exterior (matching photo!)
    const tankGeo = trackGeo(new THREE.CylinderGeometry(0.68, 0.72, 2.0, 12));
    const tankLidGeo = trackGeo(new THREE.CylinderGeometry(0.7, 0.7, 0.1, 12));
    [-4.2, -2.5, -0.8, 0.9].forEach((tz) => {
      const tank = new THREE.Mesh(tankGeo, mat.tankConcrete);
      tank.position.set(-cW / 2 - 0.75, 1.0, tz);
      ct.add(tank);
      const lid = new THREE.Mesh(tankLidGeo, mat.steelDark);
      lid.position.set(-cW / 2 - 0.75, 2.02, tz);
      ct.add(lid);
    });
    // Rain gutter downspout pipe from eave to tanks
    const pipe = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 6)),
      mat.whiteMetal
    );
    pipe.position.set(-cW / 2 - 0.38, 2.95, -2.5);
    pipe.rotation.z = -0.35;
    ct.add(pipe);

    // Interior Canteen Dining Tables, Matching Benches (for avatar sitting) & West Food Counters
    const tableTopGeo = trackGeo(new THREE.BoxGeometry(1.5, 0.1, 1.1));
    const tableLegGeo = trackGeo(new THREE.BoxGeometry(0.12, 0.68, 0.9));
    const benchSeatGeo = trackGeo(new THREE.BoxGeometry(0.38, 0.08, 1.08));
    const benchLegGeo = trackGeo(new THREE.BoxGeometry(0.12, 0.36, 0.85));
    const tableColors = [0xf59e0b, 0x38bdf8, 0x34d399, 0xfb7185];
    for (let row = 0; row < 4; row++) {
      const tz = -4.5 + row * 2.6;
      const tm = trackMat(
        new THREE.MeshStandardMaterial({
          color: tableColors[row % tableColors.length],
          roughness: 0.55,
        })
      );
      const t = new THREE.Mesh(tableTopGeo, tm);
      t.position.set(-0.25, plinthH + 0.72, tz);
      ct.add(t);

      const tLeg = new THREE.Mesh(tableLegGeo, mat.steelDark);
      tLeg.position.set(-0.25, plinthH + 0.34, tz);
      ct.add(tLeg);

      // East & West seating benches flanking each table (East bench at local x = +0.8 => world x = -36.2)
      [0.8, -1.3].forEach((bx) => {
        const bTop = new THREE.Mesh(benchSeatGeo, tm);
        bTop.position.set(bx, plinthH + 0.42, tz);
        ct.add(bTop);

        const bLeg = new THREE.Mesh(benchLegGeo, mat.steelDark);
        bLeg.position.set(bx, plinthH + 0.18, tz);
        ct.add(bLeg);
      });
    }

    // Food Serving Stalls & Counters along Interior West Wall
    [-4.6, -1.6, 1.6, 4.6].forEach((sz, idx) => {
      const counter = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.85, 0.92, 2.3)),
        mat.wallWarmWhite
      );
      counter.position.set(-2.55, plinthH + 0.46, sz);
      ct.add(counter);

      const counterTop = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.95, 0.08, 2.36)),
        idx % 2 === 0 ? mat.trimTerracotta : mat.roofBlue
      );
      counterTop.position.set(-2.55, plinthH + 0.94, sz);
      ct.add(counterTop);
    });

    for (let lz = -4.5; lz <= 4.5; lz += 4.5) {
      const lamp = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.4, 0.14, 0.45)),
        mat.porchGlow
      );
      lamp.position.set(0.1, plinthH + wallH - 0.1, lz);
      ct.add(lamp);
    }

    // Light-grey corrugated low-pitch gable roof + rectangular louvered vents on both gable ends!
    const roofGroup = new THREE.Group();
    const roof = createGableRoof(cL + 0.8, cW + 1.0, 1.85, mat.roofGrey, mat.wallCream);
    roof.rotation.y = Math.PI / 2;
    roof.position.y = plinthH + wallH;
    roofGroup.add(roof);

    [-cL / 2 - 0.38, cL / 2 + 0.38].forEach((vz) => {
      const gableFrame = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.0, 0.72, 0.12)),
        mat.wallWarmWhite
      );
      gableFrame.position.set(0, plinthH + wallH + 0.85, vz);
      roofGroup.add(gableFrame);

      const gableVent = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.84, 0.56, 0.15)),
        mat.woodWarm
      );
      gableVent.position.set(0, plinthH + wallH + 0.85, vz);
      roofGroup.add(gableVent);
    });
    ct.add(roofGroup);
    addRoofCutaway('canteen', roofGroup);

    addShadow(ct);
    tagClickable(ct, 'canteen', clickables);
    root.add(ct);
  }

  // Hollow Walk-In Restroom Builder with Male/Female Stalls, Sinks & Roof Cutaway
  const buildRestroom = (locationId: string, x: number, z: number, rotY = 0) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    addFootprintShadow(x, z, 5.5, 4);

    const baseY = 0.28;
    const wallH = 2.54;
    const plinth = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(5.4, baseY, 3.8)),
      mat.plazaTile
    );
    plinth.position.y = baseY / 2;
    g.add(plinth);

    const floor = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(4.8, 3.2)),
      mat.polishedConcrete
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = baseY + 0.01;
    floor.receiveShadow = true;
    g.add(floor);

    // Back wall (-Z), Left (-X) & Right (+X) outer walls
    const backWall = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(5.0, wallH, 0.22)),
      mat.wallWarmWhite
    );
    backWall.position.set(0, baseY + wallH / 2, -1.59);
    g.add(backWall);

    [-2.39, 2.39].forEach((wx) => {
      const sideW = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.22, wallH, 3.4)),
        mat.wallWarmWhite
      );
      sideW.position.set(wx, baseY + wallH / 2, 0);
      g.add(sideW);
    });

    // Front wall wings leaving wide open 2.1m center vestibule (-1.05..+1.05) + transom lintel
    [-1.77, 1.77].forEach((fx) => {
      const wing = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.45, wallH, 0.22)),
        mat.wallWarmWhite
      );
      wing.position.set(fx, baseY + wallH / 2, 1.59);
      g.add(wing);
    });
    const frontLintel = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.2, 0.45, 0.22)),
      mat.wallWarmWhite
    );
    frontLintel.position.set(0, baseY + wallH - 0.22, 1.59);
    g.add(frontLintel);

    const maleM = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.65 })
    );
    const femaleM = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.65 })
    );
    const malePanel = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.15, 1.9, 0.12)),
      maleM
    );
    malePanel.position.set(-1.75, 1.25, 1.72);
    g.add(malePanel);

    const femalePanel = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.15, 1.9, 0.12)),
      femaleM
    );
    femalePanel.position.set(1.75, 1.25, 1.72);
    g.add(femalePanel);

    // Interior center divider between Male (-X) & Female (+X) sides + rear toilet stalls + front sinks
    const centerDiv = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.16, 2.1, 2.2)),
      mat.wallCream
    );
    centerDiv.position.set(0, baseY + 1.05, -0.45);
    g.add(centerDiv);

    [-1.4, 1.4].forEach((sx, sIdx) => {
      const stallPart = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.08, 1.85, 1.1)),
        sIdx === 0 ? maleM : femaleM
      );
      stallPart.position.set(sx, baseY + 0.92, -0.95);
      g.add(stallPart);

      const sinkCounter = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.5, 0.72, 1.15)),
        mat.marbleLight
      );
      sinkCounter.position.set(sIdx === 0 ? -2.02 : 2.02, baseY + 0.36, 0.35);
      g.add(sinkCounter);
    });

    const light = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.8, 0.16, 0.2)),
      mat.porchGlow
    );
    light.position.set(0, 2.6, 1.78);
    g.add(light);

    const roof = createGableRoof(5.3, 3.7, 1.15, mat.roofBlue, mat.wallCream);
    roof.position.y = 2.82;
    g.add(roof);
    addRoofCutaway(locationId, roof);

    addShadow(g);
    tagClickable(g, locationId, clickables);
    root.add(g);
  };

  buildRestroom('restroom-canteen', -37, 7.5, Math.PI / 2);
  buildRestroom('restroom-front', -44.2, 48.2, Math.PI);
  buildRestroom('restroom-b2', -37, -7, Math.PI / 2);
  buildRestroom('restroom-b4', 7.5, -42.5, 0);

  // Helper: Stepped Clerestory Multi-Purpose Hall (อาคารอเนกประสงค์ 1 & 2)
  const buildSteppedMultipurposeHall = (
    locationId: string,
    x: number,
    z: number,
    lengthX: number,
    widthZ: number,
    rotY = 0
  ) => {
    const mp = new THREE.Group();
    mp.position.set(x, 0, z);
    mp.rotation.y = rotY;
    const footW = Math.abs(Math.cos(rotY)) > 0.5 ? lengthX : widthZ;
    const footD = Math.abs(Math.cos(rotY)) > 0.5 ? widthZ : lengthX;
    addFootprintShadow(x, z, footW, footD);

    const halfL = lengthX / 2;
    const halfW = widthZ / 2;
    const upperHalfW = widthZ * 0.255;
    const baseY = 0.28;
    const eaveH = 2.65;
    const lowerShoulderH = 4.35;
    const upperEaveH = 5.25;
    const peakH = 6.55;

    // Concrete Plinth
    const plinth = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(lengthX + 0.5, baseY, widthZ + 0.5)),
      mat.plazaTile
    );
    plinth.position.y = baseY / 2;
    mp.add(plinth);

    // Stepped Gable End Walls (both ends along ±X)
    const wallThick = 0.36;
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-halfW, 0);
    gableShape.lineTo(halfW, 0);
    gableShape.lineTo(halfW, eaveH);
    gableShape.lineTo(upperHalfW, lowerShoulderH);
    gableShape.lineTo(upperHalfW, upperEaveH);
    gableShape.lineTo(0, peakH);
    gableShape.lineTo(-upperHalfW, upperEaveH);
    gableShape.lineTo(-upperHalfW, lowerShoulderH);
    gableShape.lineTo(-halfW, eaveH);
    gableShape.closePath();

    const endWallGeo = trackGeo(
      new THREE.ExtrudeGeometry(gableShape, {
        depth: wallThick,
        bevelEnabled: false,
      })
    );
    endWallGeo.rotateY(Math.PI / 2);
    endWallGeo.translate(-wallThick / 2, baseY, 0);

    [-halfL + wallThick / 2, halfL - wallThick / 2].forEach((ex) => {
      const endWall = new THREE.Mesh(endWallGeo, mat.wallWarmWhite);
      endWall.position.x = ex;
      mp.add(endWall);
    });

    // Pentagonal Gable Multi-Pane Windows on BOTH gable ends
    const winHalfW = upperHalfW * 0.68;
    const winBotY = lowerShoulderH - 0.05;
    const winSideY = upperEaveH - 0.15;
    const winPeakY = peakH - 0.55;

    const frameShape = new THREE.Shape();
    frameShape.moveTo(-(winHalfW + 0.08), winBotY - 0.07);
    frameShape.lineTo(winHalfW + 0.08, winBotY - 0.07);
    frameShape.lineTo(winHalfW + 0.08, winSideY + 0.04);
    frameShape.lineTo(0, winPeakY + 0.09);
    frameShape.lineTo(-(winHalfW + 0.08), winSideY + 0.04);
    frameShape.closePath();

    const frameGeo = trackGeo(
      new THREE.ExtrudeGeometry(frameShape, { depth: 0.06, bevelEnabled: false })
    );
    frameGeo.rotateY(Math.PI / 2);
    frameGeo.translate(-0.03, baseY, 0);

    const glassShape = new THREE.Shape();
    glassShape.moveTo(-winHalfW, winBotY);
    glassShape.lineTo(winHalfW, winBotY);
    glassShape.lineTo(winHalfW, winSideY);
    glassShape.lineTo(0, winPeakY);
    glassShape.lineTo(-winHalfW, winSideY);
    glassShape.closePath();

    const glassGeo = trackGeo(
      new THREE.ExtrudeGeometry(glassShape, { depth: 0.04, bevelEnabled: false })
    );
    glassGeo.rotateY(Math.PI / 2);
    glassGeo.translate(-0.02, baseY, 0);

    const transomGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.055, winHalfW * 2 + 0.06));

    [-1, 1].forEach((dir) => {
      const faceX = dir * (halfL + 0.02);
      const frameMesh = new THREE.Mesh(frameGeo, mat.steelDark);
      frameMesh.position.x = faceX;
      mp.add(frameMesh);

      const glassMesh = new THREE.Mesh(glassGeo, mat.windowGlow);
      glassMesh.position.x = faceX + dir * 0.025;
      mp.add(glassMesh);

      // Horizontal transom + 3 vertical mullions on pentagonal window
      const transom = new THREE.Mesh(transomGeo, mat.whiteMetal);
      transom.position.set(faceX + dir * 0.055, baseY + winSideY, 0);
      mp.add(transom);

      [-0.55, 0, 0.55].forEach((frac) => {
        const mz = frac * winHalfW;
        const slopeTopY = winPeakY - (Math.abs(mz) / winHalfW) * (winPeakY - winSideY);
        const mh = slopeTopY - winBotY;
        const mullion = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.055, mh, 0.05)),
          mat.whiteMetal
        );
        mullion.position.set(faceX + dir * 0.055, baseY + winBotY + mh / 2, mz);
        mp.add(mullion);
      });
    });

    // Recessed Side Corridor Walls, Strip Windows & Exterior Concrete Columns (±Z)
    // side = +1 (which faces East road when rotY=PI/2) leaves a wide 2.7m open center entrance doorway!
    const sideWallLen = lengthX - wallThick * 2 + 0.04;
    const recessedZ = halfW - 0.65;
    const colZ = halfW - 0.18;

    [-1, 1].forEach((side) => {
      if (side === 1) {
        const wingLen = (sideWallLen - 2.7) / 2;
        [-1, 1].forEach((dir) => {
          const wingX = dir * (1.35 + wingLen / 2);
          const lowerWing = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(wingLen, 1.45, 0.24)),
            mat.wallCream
          );
          lowerWing.position.set(wingX, baseY + 0.725, recessedZ);
          mp.add(lowerWing);

          const stripWing = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(wingLen - 0.1, 0.85, 0.16)),
            mat.windowGlow
          );
          stripWing.position.set(wingX, baseY + 1.875, recessedZ);
          mp.add(stripWing);
        });
      } else {
        // Lower solid masonry wall
        const lowerWall = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(sideWallLen, 1.45, 0.24)),
          mat.wallCream
        );
        lowerWall.position.set(0, baseY + 0.725, side * recessedZ);
        mp.add(lowerWall);

        // Upper continuous strip window band
        const stripWin = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(sideWallLen - 0.2, 0.85, 0.16)),
          mat.windowGlow
        );
        stripWin.position.set(0, baseY + 1.875, side * recessedZ);
        mp.add(stripWin);

        // Closed wooden door on back side
        const door = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(2.1, 1.8, 0.18)),
          mat.woodWarm
        );
        door.position.set(0, baseY + 0.9, side * (recessedZ + 0.04));
        mp.add(door);
      }

      // Top beam header above strip windows / open entrance
      const header = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(sideWallLen, 0.42, 0.28)),
        mat.wallWarmWhite
      );
      header.position.set(0, baseY + 2.5, side * recessedZ);
      mp.add(header);

      // Outer concrete veranda columns supporting low side eaves
      const colGeo = trackGeo(new THREE.BoxGeometry(0.32, eaveH, 0.32));
      for (let cx = -halfL + 2.2; cx <= halfL - 2.0; cx += 2.8) {
        const col = new THREE.Mesh(colGeo, mat.wallWarmWhite);
        col.position.set(cx, baseY + eaveH / 2, side * colZ);
        mp.add(col);

        const mullion = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.18, 0.95, 0.22)),
          mat.wallWarmWhite
        );
        mullion.position.set(cx, baseY + 1.88, side * recessedZ);
        mp.add(mullion);
      }

      // Veranda ceiling light strip for night glow
      for (let lx = -3.8; lx <= 3.8; lx += 3.8) {
        const porchStrip = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(1.3, 0.1, 0.25)),
          mat.porchGlow
        );
        porchStrip.position.set(lx, baseY + eaveH - 0.15, side * (halfW - 0.4));
        mp.add(porchStrip);
      }
    });

    // Interior Activity Hall Floor, Stage/Whiteboard & Tables inside MP2
    const mpFloor = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(lengthX - 0.8, widthZ - 1.4)),
      mat.polishedConcrete
    );
    mpFloor.rotation.x = -Math.PI / 2;
    mpFloor.position.y = baseY + 0.015;
    mpFloor.receiveShadow = true;
    mp.add(mpFloor);

    const mpBoard = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.08, 1.3, 3.0)),
      mat.chalkboardGreen
    );
    mpBoard.position.set(-halfL + 0.46, baseY + 1.6, 0);
    mp.add(mpBoard);

    for (let tx = -2.8; tx <= 2.8; tx += 2.8) {
      [-1.1, 1.1].forEach((tz) => {
        const tbl = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(1.5, 0.72, 0.8)),
          mat.woodWarm
        );
        tbl.position.set(tx, baseY + 0.36, tz);
        mp.add(tbl);
      });
    }

    // Roof + Clerestory Group for clean Interior Roof Cutaway
    const roofGroup = new THREE.Group();

    // Longitudinal Clerestory Louver Vent Bands (between lower roof & upper roof)
    const clerestoryH = upperEaveH - lowerShoulderH;
    const clerestoryCenterY = baseY + lowerShoulderH + clerestoryH / 2;
    [-1, 1].forEach((side) => {
      const glowBack = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(sideWallLen, clerestoryH - 0.06, 0.14)),
        mat.porchGlow
      );
      glowBack.position.set(0, clerestoryCenterY, side * (upperHalfW - 0.08));
      roofGroup.add(glowBack);

      [-0.26, 0, 0.26].forEach((dy) => {
        const slat = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(sideWallLen + 0.04, 0.12, 0.16)),
          mat.woodWarm
        );
        slat.position.set(0, clerestoryCenterY + dy, side * (upperHalfW - 0.02));
        roofGroup.add(slat);
      });
    });

    // Lower Side-Aisle Sloping Corrugated Roofs
    const lowerSlopeAngle = Math.atan2(lowerShoulderH - eaveH, halfW - upperHalfW);
    const lowerZIn = upperHalfW - 0.04;
    const lowerZOut = halfW + 0.52;
    const lowerRun = lowerZOut - lowerZIn;
    const lowerRise = lowerRun * Math.tan(lowerSlopeAngle);
    const lowerPanelLen = Math.hypot(lowerRun, lowerRise);
    const lowerYIn = baseY + lowerShoulderH + 0.06;
    const lowerYOut = lowerYIn - lowerRise;
    const lowerPanelGeo = trackGeo(
      new THREE.BoxGeometry(lengthX + 0.65, 0.18, lowerPanelLen)
    );

    [-1, 1].forEach((side) => {
      const sideRoof = new THREE.Mesh(lowerPanelGeo, mat.roofGrey);
      sideRoof.position.set(
        0,
        (lowerYIn + lowerYOut) / 2,
        side * ((lowerZIn + lowerZOut) / 2)
      );
      sideRoof.rotation.x = side * lowerSlopeAngle;
      roofGroup.add(sideRoof);
    });

    // Upper Central Raised Gable Roof
    const upperSlopeAngle = Math.atan2(peakH - upperEaveH, upperHalfW);
    const upperZOut = upperHalfW + 0.42;
    const upperRise = upperZOut * Math.tan(upperSlopeAngle);
    const upperPanelLen = Math.hypot(upperZOut, upperRise);
    const upperYPeak = baseY + peakH + 0.1;
    const upperYOut = upperYPeak - upperRise;
    const upperPanelGeo = trackGeo(
      new THREE.BoxGeometry(lengthX + 0.65, 0.18, upperPanelLen)
    );

    [-1, 1].forEach((side) => {
      const upRoof = new THREE.Mesh(upperPanelGeo, mat.roofGrey);
      upRoof.position.set(0, (upperYPeak + upperYOut) / 2, side * (upperZOut / 2));
      upRoof.rotation.x = side * upperSlopeAngle;
      roofGroup.add(upRoof);
    });

    const ridgeCap = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(lengthX + 0.72, 0.2, 0.28)),
      mat.whiteMetal
    );
    ridgeCap.position.set(0, upperYPeak + 0.06, 0);
    roofGroup.add(ridgeCap);

    mp.add(roofGroup);
    addRoofCutaway(locationId, roofGroup);

    addShadow(mp);
    tagClickable(mp, locationId, clickables);
    root.add(mp);
  };

  // อาคารทับทิม (Tubtim Building, formerly อาคารอเนกประสงค์ 1) at (-34.0, 0, 41)
  // Hollow enterable hall with rolled-up center shutter openings on North & South so the avatar can walk right inside!
  {
    const tb = new THREE.Group();
    tb.position.set(-34.0, 0, 41);
    const lengthX = 13.0;
    const widthZ = 7.4;
    addFootprintShadow(-34.0, 41, lengthX, widthZ);

    const wallH = 3.55;
    const baseY = 0.24;

    const plinth = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(lengthX + 0.5, baseY, widthZ + 0.5)),
      mat.plazaTile
    );
    plinth.position.y = baseY / 2;
    tb.add(plinth);

    const floor = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(lengthX - 0.5, widthZ - 0.5)),
      mat.polishedConcrete
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = baseY + 0.015;
    floor.receiveShadow = true;
    tb.add(floor);

    // West & East End Walls (hollow shell, no center core block!)
    [-lengthX / 2 + 0.14, lengthX / 2 - 0.14].forEach((ex) => {
      const endLow = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.28, 1.05, widthZ)),
        mat.wallLightBlueWainscot
      );
      endLow.position.set(ex, baseY + 0.525, 0);
      tb.add(endLow);

      const endTop = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.28, wallH - 1.05, widthZ)),
        mat.wallWarmWhite
      );
      endTop.position.set(ex, baseY + 1.05 + (wallH - 1.05) / 2, 0);
      tb.add(endTop);
    });

    // Long Side Walls (-Z North & +Z South) leaving open 2.6m doorway at bxDoor = +1.58 (local x = +0.28..+2.88)
    [-1, 1].forEach((side) => {
      const wzWall = side * (widthZ / 2 - 0.12);
      // Left wall span (-6.5 .. +0.28 -> len 6.78, center -3.11) & Right wall span (+2.88 .. +6.5 -> len 3.62, center +4.69)
      [
        [-3.11, 6.78],
        [4.69, 3.62],
      ].forEach(([cx, len]) => {
        const wLow = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(len, 1.05, 0.24)),
          mat.wallLightBlueWainscot
        );
        wLow.position.set(cx, baseY + 0.525, wzWall);
        tb.add(wLow);

        const wTop = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(len, wallH - 1.05, 0.24)),
          mat.wallWarmWhite
        );
        wTop.position.set(cx, baseY + 1.05 + (wallH - 1.05) / 2, wzWall);
        tb.add(wTop);
      });
    });

    // Structural Pilasters along front & back walls dividing bays
    for (let px = -lengthX / 2 + 0.2; px <= lengthX / 2 - 0.15; px += 3.15) {
      [-widthZ / 2 - 0.04, widthZ / 2 + 0.04].forEach((pz) => {
        const pilLow = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.28, 1.05, 0.14)),
          mat.wallLightBlueWainscot
        );
        pilLow.position.set(px, baseY + 0.525, pz);
        tb.add(pilLow);

        const pilTop = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.28, wallH - 1.05, 0.14)),
          mat.wallCream
        );
        pilTop.position.set(px, baseY + 1.05 + (wallH - 1.05) / 2, pz);
        tb.add(pilTop);
      });
    }

    // Side Bays: White vertical louver panels + middle clear glass + upper clerestory glass
    const sideBayXs = [-4.72, -1.58, 1.58, 4.72];
    sideBayXs.forEach((bx, idx) => {
      [-1, 1].forEach((side) => {
        const wz = side * (widthZ / 2 + 0.02);
        if (idx === 1 || idx === 2) {
          return;
        }
        const shutter = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(2.75, 0.92, 0.08)),
          mat.wallWarmWhite
        );
        shutter.position.set(bx, baseY + 1.52, wz);
        tb.add(shutter);

        const midGlass = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(2.75, 0.48, 0.1)),
          mat.windowGlow
        );
        midGlass.position.set(bx, baseY + 2.25, wz);
        tb.add(midGlass);

        const topGlass = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(2.75, 0.72, 0.1)),
          mat.windowGlow
        );
        topGlass.position.set(bx, baseY + 3.05, wz);
        tb.add(topGlass);
      });
    });

    // Center 2 Bays (-3.15 .. +3.15):
    // Left half (-1.58) = louver+glass bay; Center-Right (+1.58) = Open Rolled-Up Steel Shutter Door + Red Sign!
    const tbSignMat = trackMat(
      new THREE.MeshStandardMaterial({ map: tex.tubtimSign, roughness: 0.45 })
    );
    [-1, 1].forEach((side) => {
      const wz = side * (widthZ / 2 + 0.02);
      const bxLeft = -1.58;
      const shutterL = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(2.75, 0.92, 0.08)),
        mat.wallWarmWhite
      );
      shutterL.position.set(bxLeft, baseY + 1.52, wz);
      tb.add(shutterL);
      const midGlassL = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(2.75, 0.48, 0.1)),
        mat.windowGlow
      );
      midGlassL.position.set(bxLeft, baseY + 2.25, wz);
      tb.add(midGlassL);
      const topGlassL = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(2.75, 0.72, 0.1)),
        mat.windowGlow
      );
      topGlassL.position.set(bxLeft, baseY + 3.05, wz);
      tb.add(topGlassL);

      // Rolled-up grey shutter drum at lintel height (walkable open doorway below!)
      const bxDoor = 1.58;
      const shutterBox = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(2.68, 0.34, 0.32)),
        mat.roofGrey
      );
      shutterBox.position.set(bxDoor, baseY + 2.38, wz);
      tb.add(shutterBox);

      const breezeHeader = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(2.75, 0.95, 0.24)),
        mat.wallCream
      );
      breezeHeader.position.set(bxDoor, baseY + 3.05, side * (widthZ / 2 - 0.12));
      tb.add(breezeHeader);

      const signFace = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(1.7, 0.74)),
        tbSignMat
      );
      signFace.position.set(bxDoor, baseY + 2.95, wz + side * 0.08);
      if (side === -1) signFace.rotation.y = Math.PI;
      tb.add(signFace);
    });

    // Interior Activity Tables, Board & Ceiling Lights inside อาคารทับทิม
    const tbBoard = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.08, 1.25, 3.2)),
      mat.chalkboardGreen
    );
    tbBoard.position.set(-lengthX / 2 + 0.32, baseY + 1.65, 0);
    tb.add(tbBoard);

    [-3.4, -0.8].forEach((tx) => {
      [-1.3, 1.3].forEach((tz) => {
        const tbl = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(1.6, 0.72, 0.85)),
          mat.woodWarm
        );
        tbl.position.set(tx, baseY + 0.36, tz);
        tb.add(tbl);
      });
    });

    // Extended Steel-Truss Side Canopy Eaves along Front & Back
    [-1, 1].forEach((side) => {
      const canopy = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(lengthX + 0.7, 0.1, 1.45)),
        mat.roofGrey
      );
      canopy.position.set(0, baseY + wallH - 0.06, side * (widthZ / 2 + 0.72));
      canopy.rotation.x = side * 0.18;
      tb.add(canopy);

      for (let sx = -5.5; sx <= 5.5; sx += 2.75) {
        const strut = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.08, 0.08, 1.3)),
          mat.steelDark
        );
        strut.position.set(sx, baseY + wallH - 0.35, side * (widthZ / 2 + 0.52));
        strut.rotation.x = -side * 0.42;
        tb.add(strut);
      }
    });

    // Single Low-Pitched Grey Corrugated Gable Roof + Gable End Louver Vents (cutaway when inside!)
    const tbRoofGroup = new THREE.Group();
    const roof = createGableRoof(lengthX + 0.6, widthZ + 0.8, 1.55, mat.roofGrey, mat.wallCream);
    roof.position.y = baseY + wallH;
    tbRoofGroup.add(roof);

    [-lengthX / 2 - 0.25, lengthX / 2 + 0.25].forEach((gx) => {
      const louver = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.1, 0.65, 0.95)),
        mat.woodWarm
      );
      louver.position.set(gx, baseY + wallH + 0.72, 0);
      tbRoofGroup.add(louver);
    });
    tb.add(tbRoofGroup);
    addRoofCutaway('multipurpose-1', tbRoofGroup);

    addShadow(tb);
    tagClickable(tb, 'multipurpose-1', clickables);
    root.add(tb);
  }

  // โรงจอดรถมอเตอร์ไซค์นักเรียน (-34.0, 0, 47.2) — Attached behind (South of) อาคารอเนกประสงค์ 1
  // Long along X, wire-mesh steel cage walls, entrance gate & driveway on East side (+X)
  {
    const moto = new THREE.Group();
    moto.position.set(-34.0, 0, 47.2);
    addFootprintShadow(-34.0, 47.2, 13, 3.8);

    const slab = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(13.0, 0.16, 3.6)),
      mat.plazaTile
    );
    slab.position.y = 0.08;
    moto.add(slab);

    // Steel Cage Posts
    const postGeo = trackGeo(new THREE.CylinderGeometry(0.07, 0.08, 2.4, 6));
    for (let px = -6.3; px <= 6.3; px += 2.1) {
      [-1.7, 1.7].forEach((pz) => {
        const p = new THREE.Mesh(postGeo, mat.steelDark);
        p.position.set(px, 1.28, pz);
        moto.add(p);
      });
    }

    // Wire-Mesh Steel Cage Panels (South wall, North wall, West end, partial East wall with Gate!)
    const longCageGeo = trackGeo(new THREE.PlaneGeometry(12.6, 2.15));
    const southCage = new THREE.Mesh(longCageGeo, mat.wireMeshFence);
    southCage.position.set(0, 1.25, 1.72);
    moto.add(southCage);

    const northCage = new THREE.Mesh(longCageGeo, mat.wireMeshFence);
    northCage.position.set(0, 1.25, -1.72);
    moto.add(northCage);

    const westCage = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(3.4, 2.15)),
      mat.wireMeshFence
    );
    westCage.rotation.y = Math.PI / 2;
    westCage.position.set(-6.32, 1.25, 0);
    moto.add(westCage);

    // East Gate Frame & Open Wire-Mesh Gate Door (ฝั่งทิศตะวันออก)
    const gateDoor = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(1.9, 2.1)),
      mat.wireMeshFence
    );
    gateDoor.position.set(7.15, 1.25, 1.65);
    gateDoor.rotation.y = 0.35;
    moto.add(gateDoor);

    const gateHeader = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.18, 0.22, 3.6)),
      mat.trimTerracotta
    );
    gateHeader.position.set(6.3, 2.42, 0);
    moto.add(gateHeader);

    // Corrugated Shed Roof
    const roof = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(13.4, 0.16, 4.0)),
      mat.roofGrey
    );
    roof.position.set(0, 2.55, 0);
    roof.rotation.x = 0.08;
    moto.add(roof);

    // Warm night strip under motorcycle shed
    for (let lx = -4; lx <= 4; lx += 4) {
      const strip = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.2, 0.1, 0.25)),
        mat.porchGlow
      );
      strip.position.set(lx, 2.4, 0);
      moto.add(strip);
    }

    // 7 Cute Low-Poly Student Scooters/Motorcycles parked inside
    const bikeColors = [0xef4444, 0x3b82f6, 0xf8fafc, 0x10b981, 0xf59e0b, 0x6366f1, 0xec4899];
    bikeColors.forEach((col, i) => {
      const bike = new THREE.Group();
      bike.position.set(-5.0 + i * 1.65, 0.16, 0);
      const bMat = trackMat(
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.35, metalness: 0.3 })
      );
      const wheelG = trackGeo(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 8));
      wheelG.rotateZ(Math.PI / 2);
      [-0.45, 0.45].forEach((wz) => {
        const w = new THREE.Mesh(wheelG, mat.steelDark);
        w.position.set(0, 0.2, wz);
        bike.add(w);
      });
      const bodyB = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.28, 0.42, 1.05)),
        bMat
      );
      bodyB.position.set(0, 0.45, 0);
      bike.add(bodyB);
      const handle = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.5, 0.08, 0.1)),
        mat.whiteMetal
      );
      handle.position.set(0, 0.85, 0.38);
      bike.add(handle);
      moto.add(bike);
    });

    addShadow(moto);
    tagClickable(moto, 'motorcycle-parking', clickables);
    root.add(moto);
  }

  // อาคารอเนกประสงค์ 2 (-51.5, 0, 38) — stepped clerestory hall along Z
  buildSteppedMultipurposeHall('multipurpose-2', -51.5, 38, 13.0, 7.0, Math.PI / 2);

  // Giant Rain Tree (-8.5, 0, -20)
  {
    const rt = new THREE.Group();
    rt.position.set(-8.5, 0, -20);
    addFootprintShadow(-8.5, -20, 8, 8);

    const bench = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(2.0, 2.1, 0.55, 10)),
      mat.woodWarm
    );
    bench.position.y = 0.28;
    rt.add(bench);

    const trunk = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.55, 0.95, 4.4, 8)),
      mat.trunkBark
    );
    trunk.position.y = 2.2;
    rt.add(trunk);

    const branchGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.42, 3.6, 6));
    const branchAngles = [0.4, 1.7, 3.1, 4.5, 5.7];
    branchAngles.forEach((ang, idx) => {
      const br = new THREE.Mesh(branchGeo, mat.trunkBark);
      br.position.set(Math.cos(ang) * 1.4, 4.2, Math.sin(ang) * 1.4);
      br.rotation.z = -Math.cos(ang) * 0.65;
      br.rotation.x = Math.sin(ang) * 0.65;
      rt.add(br);

      const leafMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: idx % 2 === 0 ? 0x15803d : 0x16a34a,
          roughness: 0.85,
          flatShading: true,
        })
      );
      const puff = new THREE.Mesh(
        trackGeo(new THREE.IcosahedronGeometry(2.55, 1)),
        leafMat
      );
      puff.position.set(Math.cos(ang) * 2.4, 6.2 + (idx % 2) * 0.5, Math.sin(ang) * 2.4);
      puff.scale.set(1.25, 0.68, 1.25);
      rt.add(puff);
    });

    const crownMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.85, flatShading: true })
    );
    const crown = new THREE.Mesh(
      trackGeo(new THREE.IcosahedronGeometry(3.1, 1)),
      crownMat
    );
    crown.position.set(0, 7.2, 0);
    crown.scale.set(1.3, 0.65, 1.3);
    rt.add(crown);

    addShadow(rt);
    tagClickable(rt, 'giant-rain-tree', clickables);
    root.add(rt);
  }

  // Helper: 2-Story Teacher House (หลังที่ 1 และ 2 เป็นบ้าน 2 ชั้น)
  const buildTeacherHouse2Story = (
    x: number,
    z: number,
    roofMat: THREE.Material,
    rotY = 0
  ): THREE.Group => {
    const h = new THREE.Group();
    h.position.set(x, 0, z);
    h.rotation.y = rotY;
    addFootprintShadow(x, z, 5.4, 4.6);

    const base = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(5.2, 0.36, 4.4)),
      mat.plazaTile
    );
    base.position.y = 0.18;
    h.add(base);

    const body = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(4.6, 4.9, 3.8)),
      mat.wallWarmWhite
    );
    body.position.y = 2.8;
    h.add(body);

    const balc = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(4.7, 0.18, 0.9)),
      mat.wallCream
    );
    balc.position.set(0, 2.85, 2.25);
    h.add(balc);

    const rail = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(4.6, 0.65, 0.12)),
      mat.wallBlueAccent
    );
    rail.position.set(0, 3.25, 2.65);
    h.add(rail);

    const porch = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.2, 0.14, 1.05)),
      roofMat
    );
    porch.position.set(0.85, 2.6, 2.35);
    h.add(porch);

    const winGeo = trackGeo(new THREE.BoxGeometry(1.0, 0.9, 0.12));
    [1.65, 4.15].forEach((wy) => {
      const w1 = new THREE.Mesh(winGeo, mat.windowGlow);
      w1.position.set(-1.1, wy, 1.92);
      h.add(w1);
      const w2 = new THREE.Mesh(winGeo, mat.windowGlow);
      w2.position.set(-1.1, wy, -1.92);
      h.add(w2);
      const w3 = new THREE.Mesh(winGeo, mat.windowGlow);
      w3.position.set(1.1, wy, -1.92);
      h.add(w3);
    });
    const wUpperR = new THREE.Mesh(winGeo, mat.windowGlow);
    wUpperR.position.set(1.1, 4.15, 1.92);
    h.add(wUpperR);

    const door = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.85, 1.75, 0.12)),
      mat.woodWarm
    );
    door.position.set(0.85, 1.25, 1.92);
    h.add(door);

    const porchLamp = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.16, 8, 8)),
      mat.lampBulb
    );
    porchLamp.position.set(0.85, 2.4, 2.08);
    h.add(porchLamp);

    const roof = createGableRoof(5.1, 4.3, 1.5, roofMat, mat.wallCream);
    roof.position.y = 5.25;
    h.add(roof);

    addShadow(h);
    return h;
  };

  // Helper: 1-Story Teacher House (for East Teacher House)
  const buildTeacherHouse = (
    x: number,
    z: number,
    roofMat: THREE.Material,
    rotY = 0
  ): THREE.Group => {
    const h = new THREE.Group();
    h.position.set(x, 0, z);
    h.rotation.y = rotY;
    addFootprintShadow(x, z, 5.2, 4.4);

    const base = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(5.0, 0.36, 4.2)),
      mat.plazaTile
    );
    base.position.y = 0.18;
    h.add(base);

    const body = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(4.4, 2.5, 3.6)),
      mat.wallWarmWhite
    );
    body.position.y = 1.6;
    h.add(body);

    const porch = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.0, 0.16, 1.1)),
      roofMat
    );
    porch.position.set(0.8, 2.4, 2.25);
    h.add(porch);

    const winGeo = trackGeo(new THREE.BoxGeometry(1.0, 0.95, 0.12));
    const w1 = new THREE.Mesh(winGeo, mat.windowGlow);
    w1.position.set(-1.1, 1.75, 1.82);
    h.add(w1);
    const w2 = new THREE.Mesh(winGeo, mat.windowGlow);
    w2.position.set(-1.1, 1.75, -1.82);
    h.add(w2);
    const w3 = new THREE.Mesh(winGeo, mat.windowGlow);
    w3.position.set(1.1, 1.75, -1.82);
    h.add(w3);

    const door = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.85, 1.75, 0.12)),
      mat.woodWarm
    );
    door.position.set(0.85, 1.25, 1.82);
    h.add(door);

    const porchLamp = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.16, 8, 8)),
      mat.lampBulb
    );
    porchLamp.position.set(0.85, 2.28, 1.98);
    h.add(porchLamp);

    const roof = createGableRoof(4.8, 4.0, 1.4, roofMat, mat.wallCream);
    roof.position.y = 2.85;
    h.add(roof);

    addShadow(h);
    return h;
  };

  // 3 Teacher Houses moved closer to Giant Rain Tree ([-8.5, -20]) in ONE straight line
  // (House 1 & 2 = 2-story, House 3 = 5-unit connected row-house stopping before Pond!)
  {
    const groupWest = new THREE.Group();
    const lineRot = Math.PI * 0.41;

    groupWest.add(buildTeacherHouse2Story(-16.8, -23.5, mat.roofRedTile, lineRot));
    groupWest.add(buildTeacherHouse2Story(-14.2, -31.2, mat.roofBlue, lineRot));

    // 3rd House: Long 5-unit connected row-house along the exact same line right before Pond!
    const rowHouse = new THREE.Group();
    rowHouse.position.set(-10.6, 0, -42.0);
    rowHouse.rotation.y = lineRot;
    addFootprintShadow(-10.6, -42.0, 5.2, 13.5);

    const rowLen = 13.5;
    const rBase = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(rowLen + 0.6, 0.36, 4.4)),
      mat.plazaTile
    );
    rBase.position.y = 0.18;
    rowHouse.add(rBase);

    const rBody = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(rowLen, 2.6, 3.6)),
      mat.wallWarmWhite
    );
    rBody.position.y = 1.65;
    rowHouse.add(rBody);

    const rPorch = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(rowLen + 0.2, 0.16, 1.15)),
      mat.roofRedTile
    );
    rPorch.position.set(0, 2.45, 2.25);
    rowHouse.add(rPorch);

    const uWinGeo = trackGeo(new THREE.BoxGeometry(0.9, 0.9, 0.12));
    const uDoorGeo = trackGeo(new THREE.BoxGeometry(0.75, 1.75, 0.12));
    const dividerGeo = trackGeo(new THREE.BoxGeometry(0.14, 2.55, 0.3));
    for (let u = 0; u < 5; u++) {
      const ux = -5.2 + u * 2.6;
      const winF = new THREE.Mesh(uWinGeo, mat.windowGlow);
      winF.position.set(ux - 0.52, 1.75, 1.82);
      rowHouse.add(winF);

      const winB = new THREE.Mesh(uWinGeo, mat.windowGlow);
      winB.position.set(ux, 1.75, -1.82);
      rowHouse.add(winB);

      const door = new THREE.Mesh(uDoorGeo, mat.woodWarm);
      door.position.set(ux + 0.45, 1.25, 1.82);
      rowHouse.add(door);

      const pLamp = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.14, 8, 8)),
        mat.lampBulb
      );
      pLamp.position.set(ux + 0.45, 2.3, 1.98);
      rowHouse.add(pLamp);

      if (u < 4) {
        const div = new THREE.Mesh(dividerGeo, mat.trimTerracotta);
        div.position.set(ux + 1.3, 1.62, 1.88);
        rowHouse.add(div);
      }
    }

    const rRoof = createGableRoof(rowLen + 0.5, 4.1, 1.45, mat.roofRedTile, mat.wallCream);
    rRoof.position.y = 2.95;
    rowHouse.add(rRoof);

    addShadow(rowHouse);
    groupWest.add(rowHouse);

    tagClickable(groupWest, 'teacher-houses-west', clickables);
    root.add(groupWest);
  }

  // ════════════════════════════════════════════════════════════════
  // 5. EAST ZONE: AUDITORIUM 1, FULL-LENGTH FOOTBALL FIELD, PETANQUE,
  //    AUDITORIUM 2, BUILDING 4, LARGE POND BEHIND B4, EAST TEACHER HOUSE
  // ════════════════════════════════════════════════════════════════
  // Realistic Hollow Enterable Auditorium Builder (polished concrete floor, East raised stage + steps/backdrop,
  // audience seating rows with wide central aisle, open West double entrance, + Auditorium 1 South attached Restroom)
  const buildAuditorium = (
    locationId: string,
    x: number,
    z: number,
    w: number,
    d: number
  ) => {
    const a = new THREE.Group();
    a.position.set(x, 0, z);
    addFootprintShadow(x, z, w, d);

    const floorY = 0.45;
    const wallH = 5.2;

    const plinth = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w + 0.8, floorY, d + 0.8)),
      mat.plazaTile
    );
    plinth.position.y = floorY / 2;
    a.add(plinth);

    // Polished concrete interior floor (พื้นขัดมัน)
    const polishedFloor = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(w - 0.4, d - 0.4)),
      mat.polishedConcrete
    );
    polishedFloor.rotation.x = -Math.PI / 2;
    polishedFloor.position.y = floorY + 0.015;
    polishedFloor.receiveShadow = true;
    a.add(polishedFloor);

    // West Front Entry Steps leading onto plinth
    for (let s = 0; s < 3; s++) {
      const step = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.45, 0.15, 4.0)),
        mat.trimTerracotta
      );
      step.position.set(-w / 2 - 0.95 + s * 0.34, 0.075 + s * 0.15, 0);
      a.add(step);
    }

    // Hollow Perimeter Walls:
    // East rear wall behind stage (+w/2)
    const eastWall = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.28, wallH, d)),
      mat.wallWarmWhite
    );
    eastWall.position.set(w / 2 - 0.14, floorY + wallH / 2, 0);
    a.add(eastWall);

    // West entrance wall (-w/2) with open 3.5m central doorway (z: -1.75..+1.75) + header & open double doors
    const westWingD = (d - 3.5) / 2;
    [-1, 1].forEach((side) => {
      const wing = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.28, wallH, westWingD)),
        mat.wallWarmWhite
      );
      wing.position.set(-w / 2 + 0.14, floorY + wallH / 2, side * (1.75 + westWingD / 2));
      a.add(wing);

      // Pushed-open double wooden doors flanking entrance
      const openDoor = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.1, 2.75, 0.12)),
        mat.woodWarm
      );
      openDoor.position.set(-w / 2 - 0.55, floorY + 1.38, side * 1.85);
      a.add(openDoor);
    });
    const westHeader = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.28, wallH - 3.0, 3.6)),
      mat.wallWarmWhite
    );
    westHeader.position.set(-w / 2 + 0.14, floorY + 3.0 + (wallH - 3.0) / 2, 0);
    a.add(westHeader);

    // North & South Side Walls (lower dado + upper beam leaving window bays & exterior pilasters)
    [-1, 1].forEach((side) => {
      const wz = side * (d / 2 - 0.14);
      const lowWall = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(w, 1.9, 0.28)),
        mat.wallWarmWhite
      );
      lowWall.position.set(0, floorY + 0.95, wz);
      a.add(lowWall);

      const topWall = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(w, 1.0, 0.28)),
        mat.wallWarmWhite
      );
      topWall.position.set(0, floorY + wallH - 0.5, wz);
      a.add(topWall);
    });

    const pilasterGeo = trackGeo(new THREE.BoxGeometry(0.45, wallH, 0.45));
    const winGeo = trackGeo(new THREE.BoxGeometry(1.8, 2.3, 0.12));
    for (let px = -w / 2 + 2; px <= w / 2 - 2; px += 4.0) {
      [-d / 2 - 0.05, d / 2 + 0.05].forEach((pz) => {
        const pil = new THREE.Mesh(pilasterGeo, mat.wallCream);
        pil.position.set(px, floorY + wallH / 2, pz);
        a.add(pil);
      });

      if (px + 2 < w / 2 - 1) {
        const wf = new THREE.Mesh(winGeo, mat.windowGlow);
        wf.position.set(px + 2, floorY + 3.05, d / 2 - 0.1);
        a.add(wf);
        const wb = new THREE.Mesh(winGeo, mat.windowGlow);
        wb.position.set(px + 2, floorY + 3.05, -d / 2 + 0.1);
        a.add(wb);
      }
    }

    // Raised Stage on East Side (+X) with polished wood trim, N/S steps, backdrop & podium
    const stageLen = 4.4;
    const stageX = w / 2 - stageLen / 2 - 0.2;
    const stageDeck = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(stageLen, 0.72, d - 0.8)),
      mat.woodWarm
    );
    stageDeck.position.set(stageX, floorY + 0.36, 0);
    a.add(stageDeck);

    // Stage approach steps along West front edge of stage
    [-1, 1].forEach((side) => {
      for (let s = 0; s < 3; s++) {
        const stStep = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.32, 0.18 + s * 0.18, 2.2)),
          mat.trimTerracotta
        );
        stStep.position.set(w / 2 - stageLen - 0.9 + s * 0.3, floorY + 0.09 + s * 0.09, side * 3.1);
        a.add(stStep);
      }
    });

    // Stage Curtain & Velvet Backdrop against East wall
    const curtainMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.78 })
    );
    const backdrop = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.18, 3.6, d - 1.4)),
      curtainMat
    );
    backdrop.position.set(w / 2 - 0.55, floorY + 0.72 + 1.8, 0);
    a.add(backdrop);

    const podium = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.55, 1.05, 0.65)),
      mat.woodWarm
    );
    podium.position.set(stageX - 1.4, floorY + 0.72 + 0.525, -2.1);
    a.add(podium);

    // Audience Chair Rows flanking wide central aisle (z = -3.4..-1.6 & +1.6..+3.4)
    const chairMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.65 })
    );
    const seatBaseGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.42, 0.42));
    const seatBackGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.48, 0.42));
    [-5.2, -3.5, -1.8, -0.1, 1.6].forEach((cx) => {
      [-3.4, -2.4, 2.4, 3.4].forEach((cz) => {
        const cBase = new THREE.Mesh(seatBaseGeo, chairMat);
        cBase.position.set(cx, floorY + 0.21, cz);
        a.add(cBase);
        const cBack = new THREE.Mesh(seatBackGeo, chairMat);
        cBack.position.set(cx - 0.17, floorY + 0.64, cz);
        a.add(cBack);
      });
    });

    // Entrance Portico & Ceiling Lights + Gable Roof (Roof Cutaway when inside!)
    const portico = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.2, 0.26, 4.6)),
      mat.trimTerracotta
    );
    portico.position.set(-w / 2 - 1.0, 3.4, 0);
    a.add(portico);

    const porchGlowBar = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.3, 0.16, 3.2)),
      mat.porchGlow
    );
    porchGlowBar.position.set(-w / 2 - 0.5, 3.22, 0);
    a.add(porchGlowBar);

    const audRoofGroup = new THREE.Group();
    const roof = createGableRoof(w + 0.6, d + 0.9, 3.0, mat.roofGrey, mat.wallWarmWhite);
    roof.position.y = 5.65;
    audRoofGroup.add(roof);

    for (let lx = -6; lx <= 6; lx += 4) {
      const ceilLight = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.6, 0.1, 0.55)),
        mat.porchGlow
      );
      ceilLight.position.set(lx, 5.5, 0);
      audRoofGroup.add(ceilLight);
    }
    a.add(audRoofGroup);
    addRoofCutaway(locationId, audRoofGroup);

    // Attached Restroom on the South side of Auditorium 1 with West-facing door & protruding concrete floor apron!
    if (locationId === 'auditorium-1') {
      const rrGroup = new THREE.Group();
      const rrBaseY = 0.28;
      const rrH = 2.65;

      // Protruding exterior concrete floor apron outside the West restroom entrance (local x = -8.6 .. -5.5, local z = +5.3 .. +9.2)
      const apronSlab = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(3.2, rrBaseY, 4.0)),
        mat.plazaTile
      );
      apronSlab.position.set(-7.05, rrBaseY / 2, 7.25);
      rrGroup.add(apronSlab);

      // Restroom interior slab (local x = -5.5 .. +2.5, local z = +5.3 .. +8.7)
      const rrSlab = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(8.1, rrBaseY, 3.5)),
        mat.plazaTile
      );
      rrSlab.position.set(-1.5, rrBaseY / 2, 7.0);
      rrGroup.add(rrSlab);

      const rrFloor = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(7.7, 3.1)),
        mat.polishedConcrete
      );
      rrFloor.rotation.x = -Math.PI / 2;
      rrFloor.position.set(-1.5, rrBaseY + 0.015, 7.0);
      rrFloor.receiveShadow = true;
      rrGroup.add(rrFloor);

      // South & East outer walls
      const rrSouthWall = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(8.0, rrH, 0.22)),
        mat.wallWarmWhite
      );
      rrSouthWall.position.set(-1.5, rrBaseY + rrH / 2, 8.6);
      rrGroup.add(rrSouthWall);

      const rrEastWall = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.22, rrH, 3.4)),
        mat.wallWarmWhite
      );
      rrEastWall.position.set(2.4, rrBaseY + rrH / 2, 7.0);
      rrGroup.add(rrEastWall);

      // West wall (-5.4) with wide 1.8m open doorway facing West (-X) at local z = 6.1..7.9!
      [-1, 1].forEach((side) => {
        const wWing = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.22, rrH, 0.82)),
          mat.wallWarmWhite
        );
        wWing.position.set(-5.4, rrBaseY + rrH / 2, 7.0 + side * 1.3);
        rrGroup.add(wWing);
      });
      const wLintel = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.22, 0.55, 1.9)),
        mat.wallWarmWhite
      );
      wLintel.position.set(-5.4, rrBaseY + rrH - 0.28, 7.0);
      rrGroup.add(wLintel);

      // Male (blue) & Female (pink) plaques flanking the West entrance
      const rrMale = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.1, 1.75, 0.65)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.6 }))
      );
      rrMale.position.set(-5.55, rrBaseY + 0.95, 5.75);
      rrGroup.add(rrMale);

      const rrFemale = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.1, 1.75, 0.65)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.6 }))
      );
      rrFemale.position.set(-5.55, rrBaseY + 0.95, 8.25);
      rrGroup.add(rrFemale);

      // Interior partition between Male (North half) & Female (South half) + vanity sink counter
      const rrDiv = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(2.8, 2.0, 0.16)),
        mat.wallCream
      );
      rrDiv.position.set(0.8, rrBaseY + 1.0, 7.0);
      rrGroup.add(rrDiv);

      const rrSink = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.8, 0.72, 0.55)),
        mat.marbleLight
      );
      rrSink.position.set(-2.5, rrBaseY + 0.36, 8.2);
      rrGroup.add(rrSink);

      const rrRoof = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(8.5, 0.16, 3.85)),
        mat.roofBlue
      );
      rrRoof.position.set(-1.5, rrBaseY + rrH + 0.12, 7.0);
      rrRoof.rotation.x = 0.08;
      rrGroup.add(rrRoof);
      addRoofCutaway(locationId, rrRoof);

      a.add(rrGroup);
    }

    addShadow(a);
    tagClickable(a, locationId, clickables);
    root.add(a);
  };

  buildAuditorium('auditorium-1', 25, 42, 19.5, 10.6);
  buildAuditorium('auditorium-2', 25, -20, 20.5, 10.6);

  // Full-Length Football Field (25, 0, 11) stretching from Auditorium 1 to Auditorium 2!
  {
    const fb = new THREE.Group();
    fb.position.set(25, 0, 11);

    const pitchMat = trackMat(
      new THREE.MeshStandardMaterial({ map: tex.footballPitch, roughness: 0.9 })
    );
    const pitch = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(24.5, 43.5)),
      pitchMat
    );
    pitch.rotation.x = -Math.PI / 2;
    pitch.position.y = 0.04;
    pitch.receiveShadow = true;
    fb.add(pitch);

    const postG = trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 2.0, 8));
    const barG = trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 4.8, 8));
    barG.rotateZ(Math.PI / 2);
    [-20.6, 20.6].forEach((gz) => {
      const p1 = new THREE.Mesh(postG, mat.whiteMetal);
      p1.position.set(-2.4, 1.0, gz);
      fb.add(p1);
      const p2 = new THREE.Mesh(postG, mat.whiteMetal);
      p2.position.set(2.4, 1.0, gz);
      fb.add(p2);
      const bar = new THREE.Mesh(barG, mat.whiteMetal);
      bar.position.set(0, 2.0, gz);
      fb.add(bar);
    });

    addShadow(fb, true, true);
    tagClickable(fb, 'football-field', clickables);
    root.add(fb);
  }

  // Petanque Court (7.5, 0, -7.0) aligned directly opposite Building 2 (z = -7)!
  {
    const pq = new THREE.Group();
    pq.position.set(7.5, 0, -7.0);
    addFootprintShadow(7.5, -7.0, 7.0, 6.2);

    const frame = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(6.6, 0.22, 5.8)),
      mat.woodWarm
    );
    frame.position.y = 0.11;
    pq.add(frame);

    const gravelMat = trackMat(
      new THREE.MeshStandardMaterial({ map: tex.petanqueCourt, roughness: 0.92 })
    );
    const surface = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(6.0, 5.2)),
      gravelMat
    );
    surface.rotation.x = -Math.PI / 2;
    surface.position.y = 0.235;
    surface.receiveShadow = true;
    pq.add(surface);

    const bouleGeo = trackGeo(new THREE.SphereGeometry(0.14, 8, 8));
    [
      [-1.0, 0.7],
      [-0.7, 1.0],
      [1.2, -0.9],
      [1.5, -0.6],
    ].forEach(([bx, bz]) => {
      const b = new THREE.Mesh(bouleGeo, mat.steelDark);
      b.position.set(bx, 0.34, bz);
      pq.add(b);
    });

    const bench = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.55, 0.45, 3.2)),
      mat.trimTerracotta
    );
    bench.position.set(3.55, 0.24, 0);
    pq.add(bench);

    addShadow(pq, true, true);
    tagClickable(pq, 'petanque-court', clickables);
    root.add(pq);
  }

  // Water Supply Tower & Reserve Tanks (แท้งน้ำประปา) at (6.5, 0, -25.0) right at corner before turning to Building 4
  {
    const wt = new THREE.Group();
    wt.position.set(6.5, 0, -25.0);
    addFootprintShadow(6.5, -25.0, 5.5, 5.5);

    const pad = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(5.2, 0.24, 5.2)),
      mat.plazaTile
    );
    pad.position.y = 0.12;
    wt.add(pad);

    // 4 Concrete Support Columns forming elevated tower frame
    const legGeo = trackGeo(new THREE.BoxGeometry(0.32, 4.45, 0.32));
    [
      [-1.1, -1.1],
      [1.1, -1.1],
      [-1.1, 1.1],
      [1.1, 1.1],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(legGeo, mat.wallWarmWhite);
      leg.position.set(lx - 0.5, 2.45, lz);
      wt.add(leg);
    });

    // Horizontal Cross-Beams at 2 levels
    [1.8, 3.3].forEach((by) => {
      [-1.1, 1.1].forEach((bz) => {
        const bxBeam = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(2.45, 0.22, 0.24)),
          mat.wallWarmWhite
        );
        bxBeam.position.set(-0.5, by, bz);
        wt.add(bxBeam);
      });
      [-1.6, 0.6].forEach((bx) => {
        const bzBeam = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.24, 0.22, 2.45)),
          mat.wallWarmWhite
        );
        bzBeam.position.set(bx, by, 0);
        wt.add(bzBeam);
      });
    });

    // Elevated Service Deck + Steel Guardrail
    const deck = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.1, 0.24, 3.1)),
      mat.plazaTile
    );
    deck.position.set(-0.5, 4.65, 0);
    wt.add(deck);

    const guardGeoX = trackGeo(new THREE.BoxGeometry(3.0, 0.08, 0.08));
    const guardGeoZ = trackGeo(new THREE.BoxGeometry(0.08, 0.08, 3.0));
    [-1.45, 1.45].forEach((offset) => {
      const gx = new THREE.Mesh(guardGeoX, mat.steelDark);
      gx.position.set(-0.5, 5.35, offset);
      wt.add(gx);
      const gz = new THREE.Mesh(guardGeoZ, mat.steelDark);
      gz.position.set(-0.5 + offset, 5.35, 0);
      wt.add(gz);
    });

    // Main Elevated Cylindrical Blue Water Tank (หอถังสูง)
    const upperTank = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(1.18, 1.18, 2.35, 14)),
      mat.roofBlue
    );
    upperTank.position.set(-0.5, 5.95, 0);
    wt.add(upperTank);

    const upperBand = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(1.22, 1.22, 0.26, 14)),
      mat.whiteMetal
    );
    upperBand.position.set(-0.5, 5.95, 0);
    wt.add(upperBand);

    const upperDome = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(1.28, 0.72, 14)),
      mat.roofBlue
    );
    upperDome.position.set(-0.5, 7.45, 0);
    wt.add(upperDome);

    const ventCap = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.45, 8)),
      mat.whiteMetal
    );
    ventCap.position.set(-0.5, 7.88, 0);
    wt.add(ventCap);

    // Steel Maintenance Ladder & Main Supply Riser Pipe
    const ladderMat = mat.steelDark;
    [-0.18, 0.18].forEach((lz) => {
      const rail = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.035, 0.035, 4.75, 6)),
        ladderMat
      );
      rail.position.set(-2.02, 2.6, lz);
      wt.add(rail);
    });
    for (let ry = 0.6; ry <= 4.7; ry += 0.45) {
      const rung = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.05, 0.05, 0.38)),
        ladderMat
      );
      rung.position.set(-2.02, ry, 0);
      wt.add(rung);
    }

    const riserPipe = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.09, 0.09, 4.6, 8)),
      mat.roofBlue
    );
    riserPipe.position.set(0.45, 2.5, 0.85);
    wt.add(riserPipe);

    // Secondary Ground Water Storage Tank + Booster Pump Shelter beside tower
    const groundTank = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.88, 0.92, 2.1, 14)),
      mat.roofBlue
    );
    groundTank.position.set(1.45, 1.28, -0.8);
    wt.add(groundTank);

    const groundTankCap = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(0.92, 0.35, 14)),
      mat.whiteMetal
    );
    groundTankCap.position.set(1.45, 2.5, -0.8);
    wt.add(groundTankCap);

    const pumpRoof = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.4, 0.12, 1.4)),
      mat.roofRedTile
    );
    pumpRoof.position.set(1.45, 1.35, 1.15);
    wt.add(pumpRoof);
    const pumpBox = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.85, 0.65, 0.8)),
      mat.steelDark
    );
    pumpBox.position.set(1.45, 0.56, 1.15);
    wt.add(pumpBox);

    addShadow(wt, true, true);
    tagClickable(wt, 'water-tower', clickables);
    root.add(wt);
  }

  // Academic Building 4 (4 Stories with Open Ground-Floor Lobby) at (24, 0, -37)
  {
    const b4 = new THREE.Group();
    b4.position.set(24, 0, -37);
    addFootprintShadow(24, -37, 21, 7.5);

    const w = 21.0;
    const d = 7.2;

    const slab = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w + 0.8, 0.45, d + 0.8)),
      mat.plazaTile
    );
    slab.position.y = 0.22;
    b4.add(slab);

    const groundColGeo = trackGeo(new THREE.BoxGeometry(0.55, 3.5, 0.55));
    for (let cx = -9.5; cx <= 9.5; cx += 3.8) {
      [-3.1, 3.1].forEach((cz) => {
        const col = new THREE.Mesh(groundColGeo, mat.wallWarmWhite);
        col.position.set(cx, 2.15, cz);
        b4.add(col);
      });
    }

    for (let lx = -6; lx <= 6; lx += 4) {
      const lobbyLight = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.4, 0.14, 0.6)),
        mat.porchGlow
      );
      lobbyLight.position.set(lx, 3.72, 0);
      b4.add(lobbyLight);

      const bench = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(2.0, 0.42, 0.7)),
        mat.wallBlueAccent
      );
      bench.position.set(lx, 0.65, 0);
      b4.add(bench);
    }

    const upperBody = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w, 9.0, d - 1.1)),
      mat.wallWarmWhite
    );
    upperBody.position.set(0, 8.35, -0.35);
    b4.add(upperBody);

    const floorYs = [3.85, 6.85, 9.85];
    const winGeo = trackGeo(new THREE.BoxGeometry(1.7, 1.35, 0.12));
    floorYs.forEach((fy) => {
      const balc = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(w, 0.22, 1.35)),
        mat.wallCream
      );
      balc.position.set(0, fy, 2.95);
      b4.add(balc);

      const rail = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(w - 0.3, 0.85, 0.16)),
        mat.wallBlueAccent
      );
      rail.position.set(0, fy + 0.52, 3.55);
      b4.add(rail);

      for (let wx = -8.2; wx <= 8.2; wx += 2.75) {
        const wf = new THREE.Mesh(winGeo, mat.windowGlow);
        wf.position.set(wx, fy + 1.45, 2.72);
        b4.add(wf);
        const wb = new THREE.Mesh(winGeo, mat.windowGlow);
        wb.position.set(wx, fy + 1.45, -3.42);
        b4.add(wb);
      }
    });

    const stairTower = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.2, 12.6, 1.4)),
      mat.wallBlueAccent
    );
    stairTower.position.set(0, 6.6, 3.3);
    b4.add(stairTower);

    const roof = createGableRoof(w + 0.6, d + 1.0, 2.5, mat.roofBlue, mat.wallWarmWhite);
    roof.position.set(0, 12.85, 0);
    b4.add(roof);

    addShadow(b4);
    tagClickable(b4, 'building-4', clickables);
    root.add(b4);
  }

  // East Teacher House aligned directly with Auditorium 2 (43, 0, -20)
  {
    const eastHouse = buildTeacherHouse(43, -20, mat.roofRedTile, -Math.PI / 2);
    tagClickable(eastHouse, 'teacher-house-east', clickables);
    root.add(eastHouse);
  }

  // Large Scenic School Pond behind Building 4 (22, 0, -53)
  {
    const pondGroup = new THREE.Group();
    pondGroup.position.set(22, 0, -53);

    const bank = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(16.5, 17.5, 0.22, 16)),
      mat.pondBank
    );
    bank.scale.set(1.12, 1, 0.52);
    bank.position.y = 0.04;
    bank.receiveShadow = true;
    pondGroup.add(bank);

    const water = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(15.2, 15.2, 0.26, 16)),
      mat.pondWater
    );
    water.scale.set(1.1, 1, 0.48);
    water.position.y = 0.07;
    water.receiveShadow = true;
    pondGroup.add(water);

    tagClickable(pondGroup, 'school-pond', clickables);
    root.add(pondGroup);
  }

  // ════════════════════════════════════════════════════════════════
  // 6. PERIMETER & CAMPUS LOW-POLY TREES (InstancedMesh)
  // ════════════════════════════════════════════════════════════════
  const treePositions: Array<[number, number, number, 'broad' | 'pine']> = [];
  // Trees along South front & West angled road
  for (let x = -58; x <= 50; x += 9.5) {
    if (Math.abs(x) < 7 || Math.abs(x + 25) < 6 || (x >= 16 && x <= 29)) continue;
    treePositions.push([x, 53.0, 0.95 + ((x * 7) % 3) * 0.1, x < -40 ? 'pine' : 'broad']);
  }
  for (let i = 0; i < 14; i++) {
    const t = i / 13;
    const x = -60 + t * 28;
    const z = 50 - t * 108;
    treePositions.push([x, z, 1.0 + (i % 3) * 0.12, i < 3 ? 'pine' : 'broad']);
  }
  // Trees along East fence & North pond edge
  for (let z = 48; z >= -58; z -= 10.5) {
    treePositions.push([51, z, 1.0 + (Math.abs(z) % 3) * 0.12, 'broad']);
  }
  for (let x = -30; x <= 48; x += 8.5) {
    treePositions.push([x, -60.5, 1.05 + (Math.abs(x) % 3) * 0.1, 'broad']);
  }
  // Lush Trees surrounding Basketball Court (-7.0, 44) & Beach Volleyball Court (-16.2, 44)!
  [
    // East border of Basketball (just outside entrance road hedge)
    [-2.85, 38.5],
    [-2.85, 42.5],
    [-2.85, 46.5],
    [-2.85, 50.0],
    // Between Basketball & Beach Volleyball
    [-11.6, 39.5],
    [-11.6, 44.0],
    [-11.6, 48.5],
    // West border of Beach Volleyball
    [-21.4, 38.5],
    [-21.4, 42.5],
    [-21.4, 46.5],
    [-21.4, 50.0],
    // North & South framing of Basketball & Beach Volleyball (shifted [-16.2, 37.8] so Volleyball benches sit clear)
    [-7.0, 37.8],
    [-20.6, 37.0],
    [-7.0, 50.3],
    [-16.2, 50.3],
    // Trees along central spine road (outside east hedge)
    [3.25, 48],
    [3.25, 34],
    [3.25, 20],
    [3.25, -2],
    [2.8, -16],
    [2.8, -32],
    // Trees framing the Large School Pond behind Building 4
    [3, -48],
    [4, -56],
    [41, -48],
    [41, -56],
  ].forEach(([tx, tz], i) => {
    treePositions.push([tx, tz, 0.85 + (i % 4) * 0.08, i % 9 === 0 ? 'pine' : 'broad']);
  });

  // Note: Trees directly in front (South) of Building 4 were removed to form a continuous road plaza.

  const broadTrees = treePositions.filter((t) => t[3] === 'broad');
  const pineTrees = treePositions.filter((t) => t[3] === 'pine');

  const bTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.36, 2.2, 7));
  const bCrownGeo = trackGeo(new THREE.IcosahedronGeometry(1.55, 0));
  const bTrunkInst = new THREE.InstancedMesh(bTrunkGeo, mat.trunkBark, broadTrees.length);
  const bCrownInst = new THREE.InstancedMesh(bCrownGeo, mat.canopyLeaf, broadTrees.length * 2);

  const leafColors = [
    new THREE.Color(0x22c55e),
    new THREE.Color(0x16a34a),
    new THREE.Color(0x4ade80),
    new THREE.Color(0x15803d),
  ];

  broadTrees.forEach(([tx, tz, sc], i) => {
    const s = sc * (0.88 + ((i * 13) % 5) * 0.04);
    dummy.position.set(tx, 1.1 * s, tz);
    dummy.rotation.set(0, i * 1.1, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    bTrunkInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 2.75 * s, tz);
    dummy.rotation.set(0, i * 0.7, 0);
    dummy.scale.set(s * 1.05, s * 0.9, s * 1.05);
    dummy.updateMatrix();
    bCrownInst.setMatrixAt(i * 2, dummy.matrix);
    bCrownInst.setColorAt(i * 2, leafColors[i % leafColors.length]);

    dummy.position.set(tx + 0.3 * s, 3.7 * s, tz - 0.2 * s);
    dummy.scale.set(s * 0.72, s * 0.72, s * 0.72);
    dummy.updateMatrix();
    bCrownInst.setMatrixAt(i * 2 + 1, dummy.matrix);
    bCrownInst.setColorAt(i * 2 + 1, leafColors[(i + 1) % leafColors.length]);
  });
  bTrunkInst.instanceMatrix.needsUpdate = true;
  bCrownInst.instanceMatrix.needsUpdate = true;
  if (bCrownInst.instanceColor) bCrownInst.instanceColor.needsUpdate = true;
  bTrunkInst.computeBoundingSphere();
  bCrownInst.computeBoundingSphere();
  bTrunkInst.castShadow = true;
  bCrownInst.castShadow = true;
  root.add(bTrunkInst, bCrownInst);

  if (pineTrees.length > 0) {
    const pTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.32, 3.6, 6));
    const pConeGeo = trackGeo(new THREE.ConeGeometry(1.45, 5.2, 7));
    const pTrunkInst = new THREE.InstancedMesh(pTrunkGeo, mat.trunkBark, pineTrees.length);
    const pConeInst = new THREE.InstancedMesh(pConeGeo, mat.canopyLeaf, pineTrees.length);
    pineTrees.forEach(([tx, tz, sc], i) => {
      const s = sc * 1.15;
      dummy.position.set(tx, 1.8 * s, tz);
      dummy.rotation.set(0, i, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      pTrunkInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, 5.2 * s, tz);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      pConeInst.setMatrixAt(i, dummy.matrix);
      pConeInst.setColorAt(i, leafColors[(i + 3) % leafColors.length]);
    });
    pTrunkInst.instanceMatrix.needsUpdate = true;
    pConeInst.instanceMatrix.needsUpdate = true;
    if (pConeInst.instanceColor) pConeInst.instanceColor.needsUpdate = true;
    pTrunkInst.computeBoundingSphere();
    pConeInst.computeBoundingSphere();
    pTrunkInst.castShadow = true;
    pConeInst.castShadow = true;
    root.add(pTrunkInst, pConeInst);
  }

  // ════════════════════════════════════════════════════════════════
  // 7. STREET LAMPS & NIGHT ILLUMINATION (All placed strictly on roadside grass/curbs)
  // ════════════════════════════════════════════════════════════════
  const poleGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.13, 4.2, 6));
  const armGeo = trackGeo(new THREE.BoxGeometry(0.65, 0.1, 0.1));
  const bulbGeo = trackGeo(new THREE.SphereGeometry(0.3, 8, 8));
  const poolGeo = trackGeo(new THREE.PlaneGeometry(10.5, 10.5));
  poolGeo.rotateX(-Math.PI / 2);

  const poleInst = new THREE.InstancedMesh(poleGeo, mat.steelDark, CAMPUS_LAMP_LOCATIONS.length);
  const bulbInst = new THREE.InstancedMesh(bulbGeo, mat.lampBulb, CAMPUS_LAMP_LOCATIONS.length);
  const poolInst = new THREE.InstancedMesh(poolGeo, mat.lampPool, CAMPUS_LAMP_LOCATIONS.length);
  poolInst.renderOrder = 2;

  CAMPUS_LAMP_LOCATIONS.forEach(([lx, lz], i) => {
    dummy.position.set(lx, 2.1, lz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poleInst.setMatrixAt(i, dummy.matrix);

    const arm = new THREE.Mesh(armGeo, mat.steelDark);
    arm.position.set(lx + 0.22, 4.15, lz);
    root.add(arm);

    dummy.position.set(lx + 0.45, 4.02, lz);
    dummy.updateMatrix();
    bulbInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(lx + 0.45, 0.08, lz);
    dummy.updateMatrix();
    poolInst.setMatrixAt(i, dummy.matrix);
  });
  poleInst.instanceMatrix.needsUpdate = true;
  bulbInst.instanceMatrix.needsUpdate = true;
  poolInst.instanceMatrix.needsUpdate = true;
  poleInst.computeBoundingSphere();
  bulbInst.computeBoundingSphere();
  poolInst.computeBoundingSphere();
  poleInst.castShadow = !isSoftwareGl;
  root.add(poleInst, bulbInst, poolInst);

  // 4 Key Campus Hub Warm PointLights
  const hubCoords: Array<[number, number, number]> = [
    [0, 6.5, 48],
    [-16, 8, 14],
    [-34, 7, 26],
    [24, 9, -16],
  ];
  hubCoords.forEach(([px, py, pz]) => {
    const pl = new THREE.PointLight(0xffcb6b, 0, 68, 1.25);
    pl.position.set(px, py, pz);
    root.add(pl);
    nightPointLights.push(pl);
  });

  // ════════════════════════════════════════════════════════════════
  // 8. STUDENTS, TEACHERS, JANITOR & BUILDING MAID
  // ════════════════════════════════════════════════════════════════
  const people = createSchoolPeopleSystem(root, trackGeo, trackMat);

  return {
    root,
    clickables,
    roofCutaways,
    flagMesh,
    flagBasePositions,
    nightPointLights,
    animateCharacters: people.update,
    dispose: () => {
      people.dispose();
      geometries.forEach((g) => g.dispose());
      localMaterials.forEach((m) => m.dispose());
    },
  };
}
