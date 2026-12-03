import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CAMPUS_LOCATIONS,
  OVERVIEW_CAMERA,
  computeCompassNorthDeg,
  computeTimeOfDayState,
  ndcToScreen,
  type CampusLocation,
} from '../data/campusLocations';
import { createCampusTextures } from '../three/textures';
import { createCampusMaterials } from '../three/materials';
import { buildCampusScene } from '../three/builders';
import { buildPlayerAvatar } from '../three/characters';
import {
  AVATAR_SPAWN,
  buildCampusObstacles,
  computeAvatarCameraPose,
  findNearestCampusLocation,
  findNearestSeat,
  getInteriorLocationAt,
  sitOnSeat,
  standUpFromSeat,
  stepAvatarWalk,
  type AvatarInput,
  type AvatarState,
} from '../three/avatarWalk';

interface SchoolMapCanvasProps {
  selectedId: string | null;
  targetHour: number;
  showLabels: boolean;
  overviewTrigger: number;
  avatarMode: boolean;
  sitSignal: number;
  zoomSignal: { delta: number; seq: number };
  virtualInputRef: MutableRefObject<AvatarInput>;
  compassDialRef: MutableRefObject<HTMLDivElement | null>;
  onSelectLocation: (id: string | null) => void;
  onNearbyLocationChange: (id: string | null) => void;
  onSeatStatusChange: (nearSeat: { id: string; label: string } | null, isSitting: boolean) => void;
}

// Reusable scratch math objects (zero GC in render loop)
const _v3 = new THREE.Vector3();
const _camDir = new THREE.Vector3();
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _skyCol = new THREE.Color();
const _fogCol = new THREE.Color();
const _sunCol = new THREE.Color();
const _hemiSky = new THREE.Color();
const _hemiGround = new THREE.Color();
const _winDayCol = new THREE.Color(0x38bdf8);
const _winNightCol = new THREE.Color(0xfef08a);

export function SchoolMapCanvas({
  selectedId,
  targetHour,
  showLabels,
  overviewTrigger,
  avatarMode,
  sitSignal,
  zoomSignal,
  virtualInputRef,
  compassDialRef,
  onSelectLocation,
  onNearbyLocationChange,
  onSeatStatusChange,
}: SchoolMapCanvasProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const labelRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [webglError, setWebglError] = useState(false);

  // Refs bridging React props to the single-mount WebGL lifecycle
  const onSelectRef = useRef(onSelectLocation);
  onSelectRef.current = onSelectLocation;

  const onNearbyRef = useRef(onNearbyLocationChange);
  onNearbyRef.current = onNearbyLocationChange;

  const onSeatStatusRef = useRef(onSeatStatusChange);
  onSeatStatusRef.current = onSeatStatusChange;

  const targetHourRef = useRef(targetHour);
  const currentHourRef = useRef(targetHour);

  const showLabelsRef = useRef(showLabels);
  showLabelsRef.current = showLabels;

  const selectedIdRef = useRef(selectedId);
  selectedIdRef.current = selectedId;

  const avatarModeRef = useRef(avatarMode);
  avatarModeRef.current = avatarMode;

  const virtualInputRefBridge = useRef(virtualInputRef);
  virtualInputRefBridge.current = virtualInputRef;

  const compassDialRefBridge = useRef(compassDialRef);
  compassDialRefBridge.current = compassDialRef;

  const avatarStateRef = useRef<AvatarState>({ ...AVATAR_SPAWN });
  const lastNearbyIdRef = useRef<string | null>(null);
  const lastSeatKeyRef = useRef<string>('');
  const syncAvatarModeRef = useRef<(enabled: boolean) => void>(() => {});
  const toggleSitRef = useRef<() => void>(() => {});
  const applyZoomStepRef = useRef<(delta: number) => void>(() => {});

  const flyStateRef = useRef<{
    active: boolean;
    camPos: THREE.Vector3;
    lookAt: THREE.Vector3;
  }>({
    active: false,
    camPos: new THREE.Vector3(...OVERVIEW_CAMERA.position),
    lookAt: new THREE.Vector3(...OVERVIEW_CAMERA.target),
  });

  const requestRenderRef = useRef<() => void>(() => {});

  // React to selectedId changes by starting smooth camera fly-to
  useEffect(() => {
    if (!selectedId || avatarMode) return;
    const loc = CAMPUS_LOCATIONS.find((l) => l.id === selectedId);
    if (!loc) return;
    flyStateRef.current.lookAt.set(loc.position[0], 2.2, loc.position[2]);
    flyStateRef.current.camPos.set(
      loc.position[0] + loc.cameraOffset[0],
      loc.cameraOffset[1],
      loc.position[2] + loc.cameraOffset[2]
    );
    flyStateRef.current.active = true;
    requestRenderRef.current();
  }, [selectedId, avatarMode]);

  // React to overview reset trigger
  useEffect(() => {
    if (overviewTrigger === 0) return;
    flyStateRef.current.lookAt.set(...OVERVIEW_CAMERA.target);
    flyStateRef.current.camPos.set(...OVERVIEW_CAMERA.position);
    flyStateRef.current.active = true;
    requestRenderRef.current();
  }, [overviewTrigger]);

  // React to avatar walk mode toggle
  useEffect(() => {
    syncAvatarModeRef.current(avatarMode);
    requestRenderRef.current();
  }, [avatarMode]);

  // React to HUD Sit/Stand button click
  useEffect(() => {
    if (sitSignal === 0) return;
    toggleSitRef.current();
  }, [sitSignal]);

  // React to HUD +/- zoom buttons
  useEffect(() => {
    if (zoomSignal.seq === 0) return;
    applyZoomStepRef.current(zoomSignal.delta);
  }, [zoomSignal]);

  // React to time-of-day slider updates
  useEffect(() => {
    targetHourRef.current = targetHour;
    requestRenderRef.current();
  }, [targetHour]);

  // React to label visibility toggle
  useEffect(() => {
    requestRenderRef.current();
  }, [showLabels]);

  // Mount WebGLRenderer & Three.js scene ONCE
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Software-WebGL probe (SwiftShader / llvmpipe / WARP)
    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param) || '');
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const scene = new THREE.Scene();
    const initialTod = computeTimeOfDayState(currentHourRef.current);
    scene.background = new THREE.Color(initialTod.skyColor);
    scene.fog = new THREE.FogExp2(initialTod.fogColor, 0.0032);

    // Procedural Studio Environment Map for clean PBR metallic & roof reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;
    scene.environmentIntensity = 0.55;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.5, 480);
    camera.position.set(...OVERVIEW_CAMERA.position);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...OVERVIEW_CAMERA.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.enablePan = true;
    controls.screenSpacePanning = false;
    controls.rotateSpeed = 0.88;
    controls.zoomSpeed = 1.25;
    controls.panSpeed = 0.95;
    controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };
    controls.minDistance = 10;
    controls.maxDistance = 185;
    controls.minPolarAngle = 0.14;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.update();

    // Lighting rig: Warm Directional Sun/Moon + Cool Hemisphere Fill
    const hemiLight = new THREE.HemisphereLight(
      initialTod.hemiSkyColor,
      initialTod.hemiGroundColor,
      initialTod.hemiIntensity
    );
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(
      initialTod.sunColor,
      initialTod.sunIntensity
    );
    sunLight.position.set(...initialTod.sunPosition);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 230;
    sunLight.shadow.camera.left = -78;
    sunLight.shadow.camera.right = 78;
    sunLight.shadow.camera.top = 78;
    sunLight.shadow.camera.bottom = -78;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.025;
    scene.add(sunLight);

    // Night Sky Starfield
    const starCount = 320;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = (i * 2.399963) % (Math.PI * 2);
      const phi = Math.acos(0.15 + ((i * 73) % 100) / 118);
      const r = 195;
      starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = r * Math.cos(phi);
      starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xfef9c3,
      size: 2.4,
      sizeAttenuation: false,
      transparent: true,
      opacity: initialTod.starOpacity,
      depthWrite: false,
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    // Build Campus Geometry & Materials
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const textures = createCampusTextures(maxAniso);
    const materials = createCampusMaterials(textures);
    const campus = buildCampusScene(materials, textures, isSoftwareGl);
    scene.add(campus.root);

    // Controllable 360-degree Explorer Avatar
    const playerAvatar = buildPlayerAvatar();
    playerAvatar.group.visible = avatarModeRef.current;
    playerAvatar.group.position.set(AVATAR_SPAWN.x, 0, AVATAR_SPAWN.z);
    playerAvatar.group.rotation.y = AVATAR_SPAWN.facingYaw;
    scene.add(playerAvatar.group);
    const campusObstacles = buildCampusObstacles(CAMPUS_LOCATIONS);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Apply time-of-day state to scene lights, sky, windows & street lamps
    const applyTimeOfDay = (hour: number) => {
      const tod = computeTimeOfDayState(hour);
      _skyCol.set(tod.skyColor);
      _fogCol.set(tod.fogColor);
      _sunCol.set(tod.sunColor);
      _hemiSky.set(tod.hemiSkyColor);
      _hemiGround.set(tod.hemiGroundColor);

      (scene.background as THREE.Color).copy(_skyCol);
      (scene.fog as THREE.FogExp2).color.copy(_fogCol);

      sunLight.color.copy(_sunCol);
      sunLight.intensity = tod.sunIntensity;
      sunLight.position.set(...tod.sunPosition);

      hemiLight.color.copy(_hemiSky);
      hemiLight.groundColor.copy(_hemiGround);
      hemiLight.intensity = tod.hemiIntensity;

      scene.environmentIntensity = Math.max(0.08, 0.55 - tod.nightFactor * 0.47);

      const glowNorm = Math.min(1, tod.windowEmissiveIntensity / 1.5);
      materials.windowGlow.color.copy(_winDayCol).lerp(_winNightCol, glowNorm);
      materials.windowGlow.emissiveIntensity = tod.windowEmissiveIntensity;
      materials.porchGlow.emissiveIntensity = tod.windowEmissiveIntensity * 1.15;
      materials.lampBulb.emissiveIntensity = tod.lampGlowIntensity * 1.4;
      materials.lampPool.opacity = Math.min(0.85, tod.lampGlowIntensity * 0.42);
      starMat.opacity = tod.starOpacity;

      const ptIntensity = tod.lampGlowIntensity * 28;
      for (let i = 0; i < campus.nightPointLights.length; i++) {
        campus.nightPointLights[i].intensity = ptIntensity;
      }
    };

    applyTimeOfDay(currentHourRef.current);

    // Project 3D building anchors onto floating HTML buttons & sync live 4-direction compass
    const updateFloatingLabels = () => {
      const compassEl = compassDialRefBridge.current.current;
      if (compassEl) {
        camera.getWorldDirection(_camDir);
        const northDeg = computeCompassNorthDeg(_camDir.x, _camDir.z);
        compassEl.style.transform = `rotate(${northDeg.toFixed(1)}deg)`;
      }

      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      const visible = showLabelsRef.current;

      for (let i = 0; i < CAMPUS_LOCATIONS.length; i++) {
        const loc: CampusLocation = CAMPUS_LOCATIONS[i];
        const btn = labelRefs.current[loc.id];
        if (!btn) continue;

        if (!visible) {
          btn.style.opacity = '0';
          btn.style.pointerEvents = 'none';
          continue;
        }

        _v3.set(loc.position[0], loc.labelY, loc.position[2]);
        const dist = camera.position.distanceTo(_v3);
        _v3.project(camera);

        const proj = ndcToScreen(_v3.x, _v3.y, _v3.z, w, h);
        if (!proj.visible) {
          btn.style.opacity = '0';
          btn.style.pointerEvents = 'none';
          continue;
        }

        const isSel = selectedIdRef.current === loc.id;
        const scale = isSel ? 1.04 : Math.max(0.76, Math.min(0.98, 110 / Math.max(40, dist)));
        btn.style.opacity = '1';
        btn.style.pointerEvents = 'auto';
        btn.style.transform = `translate3d(${proj.x.toFixed(1)}px, ${proj.y.toFixed(1)}px, 0) translate(-50%, -100%) scale(${scale.toFixed(3)})`;
        btn.style.zIndex = isSel
          ? '18'
          : String(Math.max(1, Math.min(15, Math.round(16 - dist / 15))));
      }
    };

    // Sync avatar mode transitions (OrbitControls <-> 360-degree third-person walk camera)
    let avatarCamSettling = false;
    let pendingJump = false;
    let lastCutawayLocId: string | null = null;
    const pressedKeys = new Set<string>();

    const updateRoofCutaways = (insideLocId: string | null) => {
      const targetId = avatarModeRef.current ? insideLocId : null;
      if (targetId === lastCutawayLocId) return;
      lastCutawayLocId = targetId;
      campus.roofCutaways.forEach((objs, locId) => {
        const visible = targetId !== locId;
        for (let i = 0; i < objs.length; i++) {
          objs[i].visible = visible;
        }
      });
    };

    const publishSeatStatus = (st: AvatarState) => {
      const near = findNearestSeat(st.x, st.z);
      const key = `${near?.id ?? ''}|${st.isSitting ? '1' : '0'}`;
      if (key !== lastSeatKeyRef.current) {
        lastSeatKeyRef.current = key;
        onSeatStatusRef.current(near ? { id: near.id, label: near.label } : null, st.isSitting);
      }
    };

    toggleSitRef.current = () => {
      if (!avatarModeRef.current) return;
      const cur = avatarStateRef.current;
      let next: AvatarState | null = null;
      if (cur.isSitting) {
        next = standUpFromSeat(cur);
      } else {
        const seat = findNearestSeat(cur.x, cur.z);
        if (seat) {
          next = sitOnSeat(cur, seat);
        }
      }
      if (!next) return;
      avatarStateRef.current = next;
      playerAvatar.group.position.set(next.x, next.floorY, next.z);
      playerAvatar.group.rotation.y = next.facingYaw;
      playerAvatar.updatePose(
        next.walkPhase,
        false,
        false,
        Math.max(0, next.y - next.floorY),
        next.isGrounded,
        next.isSitting,
        next.seatHeight
      );
      updateRoofCutaways(getInteriorLocationAt(next.x, next.z));
      publishSeatStatus(next);
      avatarCamSettling = true;
      requestRenderRef.current();
    };

    syncAvatarModeRef.current = (enabled: boolean) => {
      controls.enabled = !enabled;
      playerAvatar.group.visible = enabled;
      pendingJump = false;
      pressedKeys.clear();
      virtualInputRefBridge.current.current.jump = false;
      updateRoofCutaways(null);

      if (enabled) {
        flyStateRef.current.active = false;
        avatarStateRef.current = { ...AVATAR_SPAWN };
        playerAvatar.group.position.set(AVATAR_SPAWN.x, AVATAR_SPAWN.floorY, AVATAR_SPAWN.z);
        playerAvatar.group.rotation.y = AVATAR_SPAWN.facingYaw;
        playerAvatar.updatePose(0, false, false, 0, true, false, AVATAR_SPAWN.seatHeight);

        const spawnPose = computeAvatarCameraPose(AVATAR_SPAWN);
        camera.position.set(...spawnPose.camPos);
        controls.target.set(...spawnPose.lookAt);
        camera.lookAt(controls.target);
        avatarCamSettling = false;

        const near = findNearestCampusLocation(AVATAR_SPAWN.x, AVATAR_SPAWN.z);
        const nearId = near?.id ?? null;
        lastNearbyIdRef.current = nearId;
        onNearbyRef.current(nearId);
        lastSeatKeyRef.current = '';
        publishSeatStatus(AVATAR_SPAWN);
      } else {
        avatarCamSettling = false;
        lastNearbyIdRef.current = null;
        lastSeatKeyRef.current = '';
        onSeatStatusRef.current(null, false);
        controls.update();
      }
    };

    // Keyboard & 360-degree drag input for Avatar Mode
    const onKeyDown = (e: KeyboardEvent) => {
      if (!avatarModeRef.current) return;
      const code = e.code;
      if (code === 'KeyF') {
        if (!e.repeat) {
          e.preventDefault();
          toggleSitRef.current();
        }
        return;
      }
      if (code === 'Space') {
        e.preventDefault();
        if (!e.repeat) {
          pendingJump = true;
          requestRenderRef.current();
        }
        return;
      }
      if (
        code === 'KeyW' ||
        code === 'KeyA' ||
        code === 'KeyS' ||
        code === 'KeyD' ||
        code === 'KeyQ' ||
        code === 'KeyE' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'ShiftLeft' ||
        code === 'ShiftRight'
      ) {
        if (code.startsWith('Arrow')) {
          e.preventDefault();
        }
        pressedKeys.add(code);
        requestRenderRef.current();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      pressedKeys.delete(e.code);
    };
    const onBlur = () => {
      pressedKeys.clear();
      pendingJump = false;
    };
    const onVirtualPulse = () => {
      requestRenderRef.current();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    window.addEventListener('campus-avatar-input', onVirtualPulse);

    // Raycasting on canvas click & 360-degree avatar orbit drag + 2-finger pinch zoom
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let downX = 0;
    let downY = 0;
    let lastDragX = 0;
    let lastDragY = 0;
    let isDraggingAvatarCam = false;
    let prevPinchDist: number | null = null;
    const activePointers = new Map<number, { x: number; y: number }>();

    const getPinchDistance = () => {
      const pts = Array.from(activePointers.values());
      if (pts.length < 2) return null;
      return Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    };

    const onPointerDown = (e: PointerEvent) => {
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      downX = e.clientX;
      downY = e.clientY;
      lastDragX = e.clientX;
      lastDragY = e.clientY;
      if (avatarModeRef.current) {
        if (activePointers.size >= 2) {
          prevPinchDist = getPinchDistance();
          isDraggingAvatarCam = false;
        } else {
          isDraggingAvatarCam = true;
          prevPinchDist = null;
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (activePointers.has(e.pointerId)) {
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }
      if (!avatarModeRef.current) return;

      if (activePointers.size >= 2) {
        const dist = getPinchDistance();
        if (dist !== null && prevPinchDist !== null) {
          const pinchDelta = dist - prevPinchDist;
          avatarStateRef.current.cameraDistance = THREE.MathUtils.clamp(
            avatarStateRef.current.cameraDistance - pinchDelta * 0.03,
            4.0,
            18.0
          );
          avatarCamSettling = true;
          requestRenderRef.current();
        }
        prevPinchDist = dist;
        return;
      }

      if (!isDraggingAvatarCam) return;
      const dx = e.clientX - lastDragX;
      const dy = e.clientY - lastDragY;
      lastDragX = e.clientX;
      lastDragY = e.clientY;
      avatarStateRef.current.cameraYaw -= dx * 0.0075;
      avatarStateRef.current.cameraPitch = THREE.MathUtils.clamp(
        avatarStateRef.current.cameraPitch + dy * 0.0055,
        0.08,
        1.12
      );
      avatarCamSettling = true;
      requestRenderRef.current();
    };

    const onPointerUp = (e: PointerEvent) => {
      activePointers.delete(e.pointerId);
      if (activePointers.size < 2) {
        prevPinchDist = null;
      }
      isDraggingAvatarCam = false;
      const moveDist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (moveDist > 6 || activePointers.size > 0) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(campus.clickables, true);
      if (hits.length > 0) {
        const locId = hits[0].object.userData.locationId as string | undefined;
        if (locId) {
          onSelectRef.current(locId);
        }
      }
    };

    const onPointerCancel = (e: PointerEvent) => {
      activePointers.delete(e.pointerId);
      if (activePointers.size < 2) prevPinchDist = null;
      isDraggingAvatarCam = false;
    };

    const onWheel = (e: WheelEvent) => {
      if (!avatarModeRef.current) return;
      e.preventDefault();
      avatarStateRef.current.cameraDistance = THREE.MathUtils.clamp(
        avatarStateRef.current.cameraDistance + e.deltaY * 0.008,
        4.0,
        18.0
      );
      avatarCamSettling = true;
      requestRenderRef.current();
    };

    applyZoomStepRef.current = (delta: number) => {
      if (avatarModeRef.current) {
        avatarStateRef.current.cameraDistance = THREE.MathUtils.clamp(
          avatarStateRef.current.cameraDistance + delta * 2.2,
          4.0,
          18.0
        );
        avatarCamSettling = true;
        requestRenderRef.current();
        return;
      }
      flyStateRef.current.active = false;
      _v3.copy(camera.position).sub(controls.target);
      const currentDist = _v3.length();
      const factor = delta < 0 ? 0.76 : 1.3;
      const nextDist = THREE.MathUtils.clamp(currentDist * factor, 10, 185);
      _v3.setLength(nextDist);
      camera.position.copy(controls.target).add(_v3);
      controls.update();
      updateFloatingLabels();
      requestRenderRef.current();
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

    // Cancel camera fly-to when user grabs OrbitControls
    const onControlStart = () => {
      flyStateRef.current.active = false;
    };
    controls.addEventListener('start', onControlStart);

    // Gentle Thai Flag wave helper
    const animateFlag = (elapsed: number) => {
      const posAttr = campus.flagMesh.geometry.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const base = campus.flagBasePositions;
      for (let i = 0; i < posAttr.count; i++) {
        const bx = base[i * 3];
        const by = base[i * 3 + 1];
        const factor = Math.max(0, bx / 3.2);
        arr[i * 3 + 2] = Math.sin(bx * 2.2 - elapsed * 4.5 + by * 0.8) * 0.24 * factor;
      }
      posAttr.needsUpdate = true;
    };

    // Frame Loop: continuous rAF on GPU, coalesced afterDraw on Software WebGL
    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0;

    let renderBusy = false;
    let renderDirty = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const readAvatarInput = (): AvatarInput => {
      const v = virtualInputRefBridge.current.current;
      let forward = v.forward;
      let right = v.right;
      let turnYaw = v.turnYaw;
      if (pressedKeys.has('KeyW') || pressedKeys.has('ArrowUp')) forward += 1;
      if (pressedKeys.has('KeyS') || pressedKeys.has('ArrowDown')) forward -= 1;
      if (pressedKeys.has('KeyD') || pressedKeys.has('ArrowRight')) right += 1;
      if (pressedKeys.has('KeyA') || pressedKeys.has('ArrowLeft')) right -= 1;
      if (pressedKeys.has('KeyQ')) turnYaw -= 1;
      if (pressedKeys.has('KeyE')) turnYaw += 1;
      const sprint =
        Boolean(v.sprint) ||
        pressedKeys.has('ShiftLeft') ||
        pressedKeys.has('ShiftRight');
      const jump = pendingJump || Boolean(v.jump);
      pendingJump = false;
      v.jump = false;

      return {
        forward: Math.max(-1, Math.min(1, forward)),
        right: Math.max(-1, Math.min(1, right)),
        turnYaw: Math.max(-1, Math.min(1, turnYaw)),
        sprint,
        jump,
      };
    };

    const stepScene = (dt: number): boolean => {
      let needsAnotherFrame = false;

      // Smooth time-of-day transition
      const diffHour = targetHourRef.current - currentHourRef.current;
      if (Math.abs(diffHour) > 0.02) {
        const todLambda = isSoftwareGl ? 18 : 8;
        const alpha = 1 - Math.exp(-todLambda * dt);
        currentHourRef.current += diffHour * alpha;
        applyTimeOfDay(currentHourRef.current);
        needsAnotherFrame = true;
      } else if (currentHourRef.current !== targetHourRef.current) {
        currentHourRef.current = targetHourRef.current;
        applyTimeOfDay(currentHourRef.current);
      }

      if (avatarModeRef.current) {
        const input = readAvatarInput();
        const hasInput =
          input.forward !== 0 ||
          input.right !== 0 ||
          input.turnYaw !== 0 ||
          Boolean(input.jump);

        const nextAvatar = stepAvatarWalk(
          avatarStateRef.current,
          input,
          dt,
          campusObstacles
        );
        avatarStateRef.current = nextAvatar;

        playerAvatar.group.position.set(nextAvatar.x, nextAvatar.floorY, nextAvatar.z);
        playerAvatar.group.rotation.y = nextAvatar.facingYaw;
        playerAvatar.updatePose(
          nextAvatar.walkPhase,
          nextAvatar.isMoving,
          nextAvatar.isSprinting,
          Math.max(0, nextAvatar.y - nextAvatar.floorY),
          nextAvatar.isGrounded,
          nextAvatar.isSitting,
          nextAvatar.seatHeight
        );

        updateRoofCutaways(getInteriorLocationAt(nextAvatar.x, nextAvatar.z));
        publishSeatStatus(nextAvatar);

        const pose = computeAvatarCameraPose(nextAvatar);
        _targetPos.set(...pose.camPos);
        _targetLook.set(...pose.lookAt);

        const followLambda = isSoftwareGl ? 14 : 9.5;
        const followAlpha = 1 - Math.exp(-followLambda * dt);
        camera.position.lerp(_targetPos, followAlpha);
        controls.target.lerp(_targetLook, followAlpha);
        camera.lookAt(controls.target);

        if (
          hasInput ||
          !nextAvatar.isGrounded ||
          camera.position.distanceTo(_targetPos) > 0.12 ||
          controls.target.distanceTo(_targetLook) > 0.08
        ) {
          needsAnotherFrame = true;
        } else if (avatarCamSettling) {
          camera.position.copy(_targetPos);
          controls.target.copy(_targetLook);
          camera.lookAt(controls.target);
          avatarCamSettling = false;
        }

        const nearest = findNearestCampusLocation(nextAvatar.x, nextAvatar.z);
        const nearestId = nearest?.id ?? null;
        if (nearestId !== lastNearbyIdRef.current) {
          lastNearbyIdRef.current = nearestId;
          onNearbyRef.current(nearestId);
        }
      } else {
        // Smooth exponential camera fly-to in Orbit view
        if (flyStateRef.current.active) {
          const camLambda = isSoftwareGl ? 12 : 5.2;
          const camAlpha = 1 - Math.exp(-camLambda * dt);
          _targetPos.copy(flyStateRef.current.camPos);
          _targetLook.copy(flyStateRef.current.lookAt);

          camera.position.lerp(_targetPos, camAlpha);
          controls.target.lerp(_targetLook, camAlpha);

          if (
            camera.position.distanceTo(_targetPos) < 0.25 &&
            controls.target.distanceTo(_targetLook) < 0.15
          ) {
            camera.position.copy(_targetPos);
            controls.target.copy(_targetLook);
            flyStateRef.current.active = false;
          } else {
            needsAnotherFrame = true;
          }
        }

        controls.target.x = THREE.MathUtils.clamp(controls.target.x, -62, 56);
        controls.target.z = THREE.MathUtils.clamp(controls.target.z, -62, 66);
        controls.target.y = THREE.MathUtils.clamp(controls.target.y, 0, 18);
        controls.update();
      }

      updateFloatingLabels();
      return needsAnotherFrame;
    };

    const requestRender = () => {
      if (disposed || !isSoftwareGl) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const now = performance.now();
        const dt = Math.min(0.1, (now - lastTime) / 1000);
        lastTime = now;
        const activeAnim = stepScene(dt);
        renderer.render(scene, camera);
        afterDraw(() => {
          renderBusy = false;
          if (activeAnim || renderDirty) {
            requestRender();
          }
        });
      });
    };

    requestRenderRef.current = isSoftwareGl ? requestRender : () => {};

    const onControlChange = () => {
      if (isSoftwareGl && !avatarModeRef.current) {
        requestRender();
      }
    };
    controls.addEventListener('change', onControlChange);

    if (isSoftwareGl) {
      requestRender();
    } else {
      const tick = () => {
        if (disposed) return;
        const now = performance.now();
        const dt = Math.min(0.05, (now - lastTime) / 1000);
        lastTime = now;
        elapsed += dt;
        animateFlag(elapsed);
        campus.animateCharacters(elapsed);
        stepScene(dt);
        renderer.render(scene, camera);
        frameId = requestAnimationFrame(tick);
      };
      frameId = requestAnimationFrame(tick);
    }

    const onResize = () => {
      if (disposed) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      updateFloatingLabels();
      if (isSoftwareGl) requestRender();
    };
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('campus-avatar-input', onVirtualPulse);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('change', onControlChange);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('wheel', onWheel);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      playerAvatar.dispose();
      campus.dispose();
      materials.dispose();
      textures.dispose();
      starGeo.dispose();
      starMat.dispose();
      envTexture.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const tod = computeTimeOfDayState(targetHour);
  const isNightUi = tod.nightFactor > 0.55;

  if (webglError) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-sky-50 p-8 text-center">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="font-display text-lg font-bold text-slate-900">
            ไม่สามารถเปิดใช้งานมุมมอง 3 มิติได้
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            เบราว์เซอร์ของคุณยังไม่รองรับ WebGL กรุณาเปิดใช้ Hardware Acceleration หรือลองเปิดด้วยเบราว์เซอร์อื่น
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden">
      {/* Isolated WebGL canvas mount */}
      <div
        ref={mountRef}
        data-testid="campus-canvas-container"
        className="absolute inset-0 h-full w-full touch-none cursor-grab active:cursor-grabbing"
      />

      {/* Floating 3D Thai Building Labels */}
      <div
        aria-label="ป้ายชื่ออาคารบนแผนที่ 3 มิติ"
        className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
      >
        {CAMPUS_LOCATIONS.map((loc) => {
          const isSelected = selectedId === loc.id;
          return (
            <button
              key={loc.id}
              ref={(el) => {
                labelRefs.current[loc.id] = el;
              }}
              type="button"
              onClick={() => onSelectLocation(loc.id)}
              aria-label={`ดูรายละเอียด ${loc.name}`}
              style={{ opacity: 0 }}
              className={`absolute left-0 top-0 flex flex-col items-center transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 ${
                isSelected ? 'scale-105' : 'hover:brightness-105'
              }`}
            >
              <span
                className={`whitespace-nowrap rounded-lg border px-2 py-0.5 text-[11px] font-semibold shadow-md sm:px-2.5 sm:py-1 sm:text-xs ${
                  isSelected
                    ? 'border-amber-400 bg-amber-500 text-white'
                    : isNightUi
                      ? 'border-slate-600 bg-slate-900/95 text-slate-100 hover:border-amber-400'
                      : 'border-slate-200 bg-white/95 text-slate-800 hover:border-sky-400'
                }`}
              >
                {loc.shortName}
              </span>
              <span
                aria-hidden="true"
                className={`h-0 w-0 border-x-[5px] border-t-[6px] border-x-transparent ${
                  isSelected
                    ? 'border-t-amber-500'
                    : isNightUi
                      ? 'border-t-slate-900/95'
                      : 'border-t-white/95'
                }`}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
