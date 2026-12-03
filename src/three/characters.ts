import * as THREE from 'three';

export type CharacterRole = 'boy' | 'girl' | 'teacher' | 'janitor' | 'maid';
export type CharacterPose = 'standing' | 'walking' | 'seated';

export interface CharacterAssets {
  dispose: () => void;
  update: (elapsed: number) => void;
}

interface WalkingAgent {
  group: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  points: THREE.Vector3[];
  speed: number;
  phase: number;
  totalLen: number;
  segLens: number[];
}

interface IdleSwayAgent {
  prop: THREE.Object3D;
  baseRotZ: number;
  phase: number;
}

/**
 * Builds low-poly Thai school characters (boy/girl students in uniform, teachers,
 * school janitor with broom, 1 building maid with mop & bucket) and coconut palm trees.
 */
export function createSchoolPeopleSystem(
  root: THREE.Group,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T
): CharacterAssets {
  const skinMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf3c6a5, roughness: 0.78 }));
  const hairMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e1b18, roughness: 0.88 }));
  const shirtWhiteMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.75 }));
  const navyUniformMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.78 }));
  const blackShoeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 }));
  const teacherKhakiMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd6b88d, roughness: 0.78 }));
  const janitorShirtMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.75 }));
  const janitorPantsMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 }));
  const maidShirtMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.75 }));
  const bucketYellowMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 }));
  const woodHandleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.8 }));
  const broomBristleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.9 }));
  const backpackColors = [0x2563eb, 0x0d9488, 0xea580c, 0x7c3aed].map((c) =>
    trackMat(new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 }))
  );

  // Shared unit geometries (bottom-center character scale ~1.35m for students, ~1.58m for adults)
  const headGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.28, 0.28));
  const hairCapGeo = trackGeo(new THREE.BoxGeometry(0.3, 0.12, 0.3));
  const ponytailGeo = trackGeo(new THREE.BoxGeometry(0.12, 0.24, 0.12));
  const torsoGeo = trackGeo(new THREE.BoxGeometry(0.34, 0.42, 0.22));
  const skirtGeo = trackGeo(new THREE.CylinderGeometry(0.17, 0.24, 0.34, 8));
  const limbGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.42, 0.12));
  limbGeo.translate(0, -0.21, 0);
  const armGeo = trackGeo(new THREE.BoxGeometry(0.09, 0.36, 0.1));
  armGeo.translate(0, -0.18, 0);
  const packGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.3, 0.12));

  const walkers: WalkingAgent[] = [];
  const swayers: IdleSwayAgent[] = [];

  const spawnCharacter = (
    role: CharacterRole,
    pose: CharacterPose,
    packIdx = 0
  ) => {
    const g = new THREE.Group();
    const isAdult = role === 'teacher' || role === 'janitor' || role === 'maid';
    const scale = isAdult ? 1.12 : 0.92;
    g.scale.setScalar(scale);

    const hipY = pose === 'seated' ? 0.34 : 0.44;

    const topMat =
      role === 'teacher'
        ? teacherKhakiMat
        : role === 'janitor'
          ? janitorShirtMat
          : role === 'maid'
            ? maidShirtMat
            : shirtWhiteMat;

    const bottomMat =
      role === 'teacher'
        ? teacherKhakiMat
        : role === 'janitor'
          ? janitorPantsMat
          : navyUniformMat;

    // Legs (pivoted at hipY)
    const leftLeg = new THREE.Group();
    leftLeg.position.set(-0.09, hipY, 0);
    const lLegMesh = new THREE.Mesh(limbGeo, bottomMat);
    leftLeg.add(lLegMesh);
    const lShoe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.09, 0.18)), blackShoeMat);
    lShoe.position.set(0, -0.42, 0.03);
    leftLeg.add(lShoe);

    const rightLeg = new THREE.Group();
    rightLeg.position.set(0.09, hipY, 0);
    const rLegMesh = new THREE.Mesh(limbGeo, bottomMat);
    rightLeg.add(rLegMesh);
    const rShoe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.09, 0.18)), blackShoeMat);
    rShoe.position.set(0, -0.42, 0.03);
    rightLeg.add(rShoe);

    if (pose === 'seated') {
      leftLeg.rotation.x = -Math.PI / 2;
      rightLeg.rotation.x = -Math.PI / 2;
    }

    g.add(leftLeg, rightLeg);

    // Torso
    const torso = new THREE.Mesh(torsoGeo, topMat);
    torso.position.set(0, hipY + 0.21, 0);
    g.add(torso);

    // Girl pleated skirt or Maid white apron
    if (role === 'girl') {
      const skirt = new THREE.Mesh(skirtGeo, navyUniformMat);
      skirt.position.set(0, hipY - 0.08, 0);
      g.add(skirt);

      const bow = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.12, 0.08, 0.04)),
        navyUniformMat
      );
      bow.position.set(0, hipY + 0.34, 0.12);
      g.add(bow);
    } else if (role === 'maid') {
      const apron = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.32, 0.48, 0.04)),
        shirtWhiteMat
      );
      apron.position.set(0, hipY + 0.08, 0.12);
      g.add(apron);
    }

    // Arms
    const leftArm = new THREE.Group();
    leftArm.position.set(-0.22, hipY + 0.38, 0);
    leftArm.add(new THREE.Mesh(armGeo, topMat));

    const rightArm = new THREE.Group();
    rightArm.position.set(0.22, hipY + 0.38, 0);
    rightArm.add(new THREE.Mesh(armGeo, topMat));
    g.add(leftArm, rightArm);

    // Head & Hair
    const head = new THREE.Mesh(headGeo, skinMat);
    head.position.set(0, hipY + 0.56, 0);
    g.add(head);

    const hair = new THREE.Mesh(hairCapGeo, hairMat);
    hair.position.set(0, hipY + 0.68, -0.01);
    g.add(hair);

    if (role === 'girl' || role === 'maid') {
      const pony = new THREE.Mesh(ponytailGeo, hairMat);
      pony.position.set(0, hipY + 0.54, -0.17);
      g.add(pony);
    }

    if (role === 'janitor') {
      const capBrim = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.3, 0.04, 0.36)),
        navyUniformMat
      );
      capBrim.position.set(0, hipY + 0.72, 0.05);
      g.add(capBrim);
    }

    // Student Backpack (for standing/walking students)
    if ((role === 'boy' || role === 'girl') && pose !== 'seated') {
      const pack = new THREE.Mesh(packGeo, backpackColors[packIdx % backpackColors.length]);
      pack.position.set(0, hipY + 0.22, -0.16);
      g.add(pack);
    }

    // Props for Teacher, Janitor & Maid
    if (role === 'teacher') {
      const book = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.18, 0.24, 0.05)),
        backpackColors[0]
      );
      book.position.set(0, -0.32, 0.12);
      rightArm.add(book);
      rightArm.rotation.x = -0.55;
    } else if (role === 'janitor') {
      const broomPivot = new THREE.Group();
      broomPivot.position.set(0, hipY + 0.2, 0.25);
      const stick = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 1.35, 6)),
        woodHandleMat
      );
      stick.rotation.x = 0.45;
      broomPivot.add(stick);
      const bristles = new THREE.Mesh(
        trackGeo(new THREE.ConeGeometry(0.18, 0.32, 6)),
        broomBristleMat
      );
      bristles.position.set(0, -0.56, 0.28);
      bristles.rotation.x = 0.45;
      broomPivot.add(bristles);
      g.add(broomPivot);
      rightArm.rotation.x = -0.6;
      leftArm.rotation.x = -0.5;
      swayers.push({ prop: broomPivot, baseRotZ: 0, phase: 0.4 });
    } else if (role === 'maid') {
      const mopPivot = new THREE.Group();
      mopPivot.position.set(0, hipY + 0.22, 0.26);
      const stick = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 1.3, 6)),
        woodHandleMat
      );
      stick.rotation.x = 0.42;
      mopPivot.add(stick);
      const mopHead = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.32, 0.08, 0.16)),
        shirtWhiteMat
      );
      mopHead.position.set(0, -0.56, 0.26);
      mopPivot.add(mopHead);
      g.add(mopPivot);
      rightArm.rotation.x = -0.55;
      leftArm.rotation.x = -0.45;
      swayers.push({ prop: mopPivot, baseRotZ: 0, phase: 1.7 });

      // Yellow mop bucket sitting right next to the maid
      const bucket = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.18, 0.14, 0.28, 8)),
        bucketYellowMat
      );
      bucket.position.set(0.42, 0.14, 0.18);
      g.add(bucket);
    }

    return { group: g, leftLeg, rightLeg, leftArm, rightArm };
  };

  // Helper to place a walking student along a closed campus walkway loop
  const addWalkingStudent = (
    role: 'boy' | 'girl',
    waypoints: Array<[number, number]>,
    speed: number,
    phase: number,
    packIdx: number
  ) => {
    const ch = spawnCharacter(role, 'walking', packIdx);
    const points = waypoints.map(([wx, wz]) => new THREE.Vector3(wx, 0.05, wz));
    const segLens: number[] = [];
    let totalLen = 0;
    for (let i = 0; i < points.length; i++) {
      const next = points[(i + 1) % points.length];
      const len = points[i].distanceTo(next);
      segLens.push(len);
      totalLen += len;
    }

    // Initial mid-stride pose so software-WebGL snapshots look lively
    ch.group.position.copy(points[0]);
    const dir = points[1].clone().sub(points[0]);
    if (dir.lengthSq() > 0.001) {
      ch.group.rotation.y = Math.atan2(dir.x, dir.z);
    }
    ch.leftLeg.rotation.x = Math.sin(phase) * 0.42;
    ch.rightLeg.rotation.x = -Math.sin(phase) * 0.42;
    ch.leftArm.rotation.x = -Math.sin(phase) * 0.35;
    ch.rightArm.rotation.x = Math.sin(phase) * 0.35;

    root.add(ch.group);
    walkers.push({
      ...ch,
      points,
      speed,
      phase,
      totalLen,
      segLens,
    });
  };

  // ── 1. WALKING STUDENTS (นักเรียนชาย-หญิง เดินเรียน) ─────────────
  // Between Building 1 & Building 2 along Z=0 road
  addWalkingStudent('boy', [[-28, -0.4], [-4, -0.4]], 1.45, 0.2, 0);
  addWalkingStudent('girl', [[-6, 0.3], [-27, 0.3]], 1.35, 1.8, 1);
  addWalkingStudent('girl', [[-12, -0.9], [-24, -0.9]], 1.28, 3.1, 2);

  // Coming out of Building 1 corridor & stairs toward Flagpole / Futsal
  addWalkingStudent('boy', [[-10, 9.5], [-10, 15.0], [-18, 15.0], [-18, 10.5]], 1.25, 0.9, 3);
  addWalkingStudent('girl', [[-16.5, 14.5], [-5.5, 14.5], [-5.5, 34.5], [-16.5, 34.5]], 1.4, 2.4, 0);

  // Building 2 West stairwell through-passage (walking South <-> North)
  addWalkingStudent('boy', [[-25.8, -1.0], [-25.8, -12.8]], 1.2, 1.1, 1);
  addWalkingStudent('girl', [[-24.8, -12.8], [-24.8, -1.0]], 1.15, 2.9, 3);

  // Walking to/from Canteen East central staircase along West N-S road
  addWalkingStudent('girl', [[-32.2, 33], [-32.2, 10]], 1.38, 0.7, 2);
  addWalkingStudent('boy', [[-31.6, 12], [-31.6, 32]], 1.32, 2.2, 0);

  // Walking along Central Spine Road (between Gate, Futsal, and Building 4)
  addWalkingStudent('boy', [[-0.6, 48], [-0.6, 8]], 1.55, 1.4, 1);
  addWalkingStudent('girl', [[0.6, 10], [0.6, 46]], 1.48, 3.7, 3);
  addWalkingStudent('boy', [[0.4, -4], [0.4, -29], [16, -29], [0.4, -29]], 1.42, 0.5, 2);

  // ── 2. OUTDOOR TEACHERS (ครู) ────────────────────────────────────
  const outdoorTeachers: Array<[number, number, number]> = [
    [-5.5, 11.4, 0.3], // Near Building 1 East Academic Affairs Office
    [1.8, 18.0, -Math.PI / 2], // Supervising central spine road near Flagpole/Futsal
    [16.0, -31.5, Math.PI], // Near Building 4 front road
  ];
  outdoorTeachers.forEach(([tx, tz, rot]) => {
    const t = spawnCharacter('teacher', 'standing');
    t.group.position.set(tx, 0.05, tz);
    t.group.rotation.y = rot;
    root.add(t.group);
  });

  // ── 3. SCHOOL JANITOR CLEANING CAMPUS (ภารโรงทำความสะอาดโรงเรียน) ─
  {
    const janitor = spawnCharacter('janitor', 'standing');
    janitor.group.position.set(-2.6, 0.05, 31.5);
    janitor.group.rotation.y = Math.PI * 0.35;
    root.add(janitor.group);

    // Cute green campus trash bin near janitor
    const bin = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.24, 0.2, 0.55, 8)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.7 }))
    );
    bin.position.set(-1.7, 0.32, 32.0);
    root.add(bin);
  }

  // ── 4. 1 BUILDING MAID CLEANING BUILDING (แม่บ้านทำความสะอาดอาคาร 1 คน)
  {
    const maid = spawnCharacter('maid', 'standing');
    maid.group.position.set(-14.2, 0.55, 10.6); // On Building 1 ground corridor plinth
    maid.group.rotation.y = Math.PI * 0.15;
    root.add(maid.group);
  }

  // ── 5. CLASSROOM LEARNERS & CANTEEN DINERS (นักเรียนและครูในห้องเรียน/โรงอาหาร)
  const deskMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.7 }));
  const chairMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.75 }));
  const boardMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }));
  const boardFrameMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 }));
  const deskTopGeo = trackGeo(new THREE.BoxGeometry(0.7, 0.06, 0.45));
  const chairGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.32, 0.36));

  const addClassroomCluster = (cx: number, cy: number, cz: number) => {
    // Whiteboard on East interior partition wall
    const boardFrame = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.08, 1.0, 2.2)),
      boardFrameMat
    );
    boardFrame.position.set(cx + 1.82, cy + 1.45, cz);
    root.add(boardFrame);
    const board = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.09, 0.88, 2.05)),
      boardMat
    );
    board.position.set(cx + 1.8, cy + 1.45, cz);
    root.add(board);

    // Classroom Teacher facing the seated students
    const teacher = spawnCharacter('teacher', 'standing');
    teacher.group.position.set(cx + 1.2, cy, cz);
    teacher.group.rotation.y = -Math.PI / 2;
    root.add(teacher.group);

    // 4 Seated Boy & Girl Students at wooden desks facing the Teacher (+X)
    const offsets: Array<[number, number, 'boy' | 'girl']> = [
      [0.15, -0.65, 'girl'],
      [0.15, 0.65, 'boy'],
      [-0.95, -0.65, 'boy'],
      [-0.95, 0.65, 'girl'],
    ];
    offsets.forEach(([ox, oz, role]) => {
      const desk = new THREE.Mesh(deskTopGeo, deskMat);
      desk.position.set(cx + ox + 0.32, cy + 0.54, cz + oz);
      root.add(desk);

      const chair = new THREE.Mesh(chairGeo, chairMat);
      chair.position.set(cx + ox, cy + 0.16, cz + oz);
      root.add(chair);

      const student = spawnCharacter(role, 'seated');
      student.group.position.set(cx + ox, cy + 0.08, cz + oz);
      student.group.rotation.y = Math.PI / 2;
      root.add(student.group);
    });
  };

  // Building 1 Floor 2 partitioned classrooms (plinth 0.55 + floor2 height 3.12 = 3.67)
  addClassroomCluster(-23.4, 3.67, 6.65);
  addClassroomCluster(-14.9, 3.67, 6.65);
  addClassroomCluster(-10.6, 3.67, 6.65);

  // Building 2 Floor 1 & Floor 2 partitioned classrooms
  addClassroomCluster(-20.0, 0.55, -7.5);
  addClassroomCluster(-12.5, 0.55, -7.5);
  addClassroomCluster(-23.4, 3.67, -7.5);
  addClassroomCluster(-14.9, 3.67, -7.5);
  addClassroomCluster(-10.6, 3.67, -7.5);

  // Seated students eating inside Canteen (at world [-37, 0.75, 21])
  const canteenDiners: Array<[number, number, number, 'boy' | 'girl', number]> = [
    [-36.5, 0.75, 17.5, 'girl', 0],
    [-36.5, 0.75, 19.3, 'boy', Math.PI],
    [-36.5, 0.75, 22.8, 'boy', 0],
    [-36.5, 0.75, 24.5, 'girl', Math.PI],
  ];
  canteenDiners.forEach(([sx, sy, sz, role, rotY]) => {
    const st = spawnCharacter(role, 'seated');
    st.group.position.set(sx, sy, sz);
    st.group.rotation.y = rotY;
    root.add(st.group);
  });

  // Update loop (runs smoothly on GPU)
  const _pA = new THREE.Vector3();
  const _pB = new THREE.Vector3();

  const update = (elapsed: number) => {
    for (let i = 0; i < walkers.length; i++) {
      const w = walkers[i];
      if (w.totalLen <= 0.01) continue;
      let d = (elapsed * w.speed + w.phase * 4) % w.totalLen;
      let segIdx = 0;
      while (segIdx < w.segLens.length - 1 && d > w.segLens[segIdx]) {
        d -= w.segLens[segIdx];
        segIdx++;
      }
      const segLen = Math.max(0.001, w.segLens[segIdx]);
      const t = d / segLen;
      _pA.copy(w.points[segIdx]);
      _pB.copy(w.points[(segIdx + 1) % w.points.length]);
      w.group.position.lerpVectors(_pA, _pB, t);
      w.group.rotation.y = Math.atan2(_pB.x - _pA.x, _pB.z - _pA.z);

      const swing = Math.sin(elapsed * w.speed * 5.2 + w.phase);
      w.leftLeg.rotation.x = swing * 0.45;
      w.rightLeg.rotation.x = -swing * 0.45;
      w.leftArm.rotation.x = -swing * 0.36;
      w.rightArm.rotation.x = swing * 0.36;
    }

    for (let i = 0; i < swayers.length; i++) {
      const s = swayers[i];
      s.prop.rotation.z = s.baseRotZ + Math.sin(elapsed * 3.0 + s.phase) * 0.22;
    }
  };

  return {
    update,
    dispose: () => {
      // Geometries and materials are disposed by builders.ts central trackers
    },
  };
}

/**
 * Builds a cute low-poly Coconut Palm Tree (ต้นมะพร้าว) with curved segmented trunk,
 * drooping radiating palm fronds, and cluster of coconuts.
 */
export function buildCoconutTree(
  x: number,
  z: number,
  heightScale: number,
  leanAngle: number,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trunkMat: THREE.Material,
  leafMat: THREE.Material,
  coconutMat: THREE.Material
): THREE.Group {
  const tree = new THREE.Group();
  tree.position.set(x, 0, z);
  tree.rotation.y = leanAngle;

  // Slightly curved 4-segment coconut trunk
  const segCount = 4;
  let curY = 0;
  let curX = 0;
  const segH = 1.12 * heightScale;

  for (let i = 0; i < segCount; i++) {
    const rBot = (0.2 - i * 0.025) * heightScale;
    const rTop = (0.175 - i * 0.025) * heightScale;
    const seg = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(rTop, rBot, segH, 7)),
      trunkMat
    );
    const tilt = 0.08 * (i + 1);
    seg.position.set(curX + Math.sin(tilt) * (segH * 0.35), curY + segH * 0.5, 0);
    seg.rotation.z = -tilt;
    tree.add(seg);

    curX += Math.sin(tilt) * (segH * 0.72);
    curY += Math.cos(tilt) * segH * 0.94;
  }

  // Crown cluster of coconuts
  const crown = new THREE.Group();
  crown.position.set(curX, curY, 0);
  const nutGeo = trackGeo(new THREE.SphereGeometry(0.14 * heightScale, 7, 6));
  for (let c = 0; c < 3; c++) {
    const a = (c * Math.PI * 2) / 3;
    const nut = new THREE.Mesh(nutGeo, coconutMat);
    nut.position.set(Math.cos(a) * 0.16, -0.1, Math.sin(a) * 0.16);
    crown.add(nut);
  }

  // 7 Radiating arched low-poly palm fronds
  const frondGeo = trackGeo(new THREE.BoxGeometry(0.42 * heightScale, 0.06, 1.55 * heightScale));
  frondGeo.translate(0, 0, 0.78 * heightScale);
  const tipGeo = trackGeo(new THREE.ConeGeometry(0.2 * heightScale, 0.7 * heightScale, 4));
  tipGeo.rotateX(Math.PI / 2);
  tipGeo.translate(0, -0.14, 1.75 * heightScale);

  const frondCount = 7;
  for (let f = 0; f < frondCount; f++) {
    const ang = (f / frondCount) * Math.PI * 2 + 0.2;
    const frondGroup = new THREE.Group();
    frondGroup.rotation.y = ang;
    frondGroup.rotation.x = 0.22 + (f % 2) * 0.14;

    const leaf = new THREE.Mesh(frondGeo, leafMat);
    frondGroup.add(leaf);
    const tip = new THREE.Mesh(tipGeo, leafMat);
    tip.rotation.x = 0.28;
    frondGroup.add(tip);

    crown.add(frondGroup);
  }

  tree.add(crown);
  return tree;
}

export interface PlayerAvatarRig {
  group: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  updatePose: (
    walkPhase: number,
    isMoving: boolean,
    isSprinting?: boolean,
    jumpY?: number,
    isGrounded?: boolean,
    isSitting?: boolean,
    seatOffset?: number
  ) => void;
  dispose: () => void;
}

/**
 * Builds the controllable low-poly Thai student explorer avatar with orange scarf,
 * backpack, ground ring indicator, and soft contact shadow for 360° campus walking.
 */
export function buildPlayerAvatar(): PlayerAvatarRig {
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const regGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const regMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const skinMat = regMat(new THREE.MeshStandardMaterial({ color: 0xf3c6a5, roughness: 0.75 }));
  const hairMat = regMat(new THREE.MeshStandardMaterial({ color: 0x1e1b18, roughness: 0.85 }));
  const shirtMat = regMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72 }));
  const shortsMat = regMat(new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.78 }));
  const scarfMat = regMat(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5 }));
  const packMat = regMat(new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.65 }));
  const shoeMat = regMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55 }));
  const ringMat = regMat(
    new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    })
  );
  const shadowMat = regMat(
    new THREE.MeshBasicMaterial({
      color: 0x0f172a,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    })
  );

  const group = new THREE.Group();
  const body = new THREE.Group();
  body.scale.setScalar(1.06);
  group.add(body);

  // Contact shadow & glowing ground ring anchored at local floor y=0 even during jumps
  const shadowDisc = new THREE.Mesh(regGeo(new THREE.CircleGeometry(0.45, 16)), shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.055;
  group.add(shadowDisc);

  const ring = new THREE.Mesh(regGeo(new THREE.RingGeometry(0.48, 0.6, 20)), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.065;
  group.add(ring);

  const hipY = 0.46;
  const legGeo = regGeo(new THREE.BoxGeometry(0.12, 0.44, 0.13));
  legGeo.translate(0, -0.22, 0);
  const shoeGeo = regGeo(new THREE.BoxGeometry(0.13, 0.1, 0.2));

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.1, hipY, 0);
  leftLeg.add(new THREE.Mesh(legGeo, shortsMat));
  const lShoe = new THREE.Mesh(shoeGeo, shoeMat);
  lShoe.position.set(0, -0.43, 0.03);
  leftLeg.add(lShoe);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.1, hipY, 0);
  rightLeg.add(new THREE.Mesh(legGeo, shortsMat));
  const rShoe = new THREE.Mesh(shoeGeo, shoeMat);
  rShoe.position.set(0, -0.43, 0.03);
  rightLeg.add(rShoe);

  body.add(leftLeg, rightLeg);

  const torso = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.38, 0.46, 0.24)), shirtMat);
  torso.position.set(0, hipY + 0.23, 0);
  body.add(torso);

  const scarf = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.4, 0.1, 0.28)), scarfMat);
  scarf.position.set(0, hipY + 0.44, 0.02);
  body.add(scarf);

  const pack = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.28, 0.34, 0.14)), packMat);
  pack.position.set(0, hipY + 0.24, -0.17);
  body.add(pack);

  const armGeo = regGeo(new THREE.BoxGeometry(0.1, 0.38, 0.11));
  armGeo.translate(0, -0.19, 0);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.24, hipY + 0.4, 0);
  leftArm.add(new THREE.Mesh(armGeo, shirtMat));

  const rightArm = new THREE.Group();
  rightArm.position.set(0.24, hipY + 0.4, 0);
  rightArm.add(new THREE.Mesh(armGeo, shirtMat));
  body.add(leftArm, rightArm);

  const head = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.3, 0.3, 0.3)), skinMat);
  head.position.set(0, hipY + 0.62, 0);
  body.add(head);

  const hair = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.32, 0.12, 0.32)), hairMat);
  hair.position.set(0, hipY + 0.74, -0.01);
  body.add(hair);

  const capCrown = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.33, 0.1, 0.33)), scarfMat);
  capCrown.position.set(0, hipY + 0.79, 0);
  body.add(capCrown);

  const capVisor = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.32, 0.04, 0.18)), scarfMat);
  capVisor.position.set(0, hipY + 0.74, 0.21);
  body.add(capVisor);

  body.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  const updatePose = (
    walkPhase: number,
    isMoving: boolean,
    isSprinting = false,
    jumpY = 0,
    isGrounded = true,
    isSitting = false,
    seatOffset = 0.45
  ) => {
    const shadowScale = Math.max(0.45, 1 - jumpY * 0.28);
    shadowDisc.scale.setScalar(shadowScale);
    ring.scale.setScalar(shadowScale);

    if (isSitting) {
      leftLeg.rotation.x = -Math.PI / 2;
      rightLeg.rotation.x = -Math.PI / 2;
      leftArm.rotation.x = -0.28;
      rightArm.rotation.x = -0.28;
      body.rotation.x = 0;
      body.position.y = Math.max(0.02, seatOffset - 0.34);
      return;
    }

    if (!isGrounded) {
      // Mid-air jump tuck pose
      leftLeg.rotation.x = -0.45;
      rightLeg.rotation.x = 0.35;
      leftArm.rotation.x = -0.85;
      rightArm.rotation.x = -0.85;
      body.rotation.x = 0.08;
      body.position.y = jumpY;
      return;
    }

    if (isMoving) {
      const swing = Math.sin(walkPhase);
      const amp = isSprinting ? 0.82 : 0.55;
      const armAmp = isSprinting ? 0.72 : 0.45;
      leftLeg.rotation.x = swing * amp;
      rightLeg.rotation.x = -swing * amp;
      leftArm.rotation.x = -swing * armAmp;
      rightArm.rotation.x = swing * armAmp;
      body.rotation.x = isSprinting ? 0.16 : 0.05;
      body.position.y = jumpY + Math.abs(Math.cos(walkPhase)) * (isSprinting ? 0.09 : 0.05);
    } else {
      leftLeg.rotation.x = 0;
      rightLeg.rotation.x = 0;
      leftArm.rotation.x = 0;
      rightArm.rotation.x = 0;
      body.rotation.x = 0;
      body.position.y = jumpY;
    }
  };

  return {
    group,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    updatePose,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

