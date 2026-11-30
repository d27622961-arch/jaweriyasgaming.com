import * as THREE from 'three';
import { SurfaceMaterialType, TrackSpec } from '../types/game';
import { buildJungleStickTrack } from './JungleTrackBuilder';
import { ProceduralTexturePack } from './textures';

export interface RampFeature {
  id: string;
  zStart: number;
  zEnd: number;
  xMin: number;
  xMax: number;
  height: number;
  kind: 'kicker' | 'tabletop';
}

export interface LoopFeature {
  id: string;
  zCenter: number;
  radius: number;
  xMin: number;
  xMax: number;
}

export interface HazardFeature {
  id: string;
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  height: number;
}

export interface CoinItem {
  id: string;
  x: number;
  y: number;
  z: number;
  collected: boolean;
  meshIndex: number;
}

export type PlankSegmentKind =
  | 'platform'
  | 'plank'
  | 'bamboo'
  | 'steel-beam'
  | 'bridge'
  | 'seesaw'
  | 'swing-beam'
  | 'log-ramp';

export interface PlankSegment {
  id: string;
  kind: PlankSegmentKind;
  zStart: number;
  zEnd: number;
  yStart: number;
  yEnd: number;
  xCenter: number;
  halfWidth: number;
  surfaceType: SurfaceMaterialType;
  // Interactive dynamics
  mesh?: THREE.Object3D;
  seesawTilt: number;
  seesawVel: number;
  swingAmp: number;
  swingSpeed: number;
  swingPhase: number;
  currentXCenter: number;
  isCheckpoint?: boolean;
}

export interface SurfaceSample {
  y: number;
  slopeAngle: number; // pitch radians (negative = nose up)
  onRoad: boolean;
  onRamp: boolean;
  supported: boolean;
  centerX: number;
  halfWidth: number;
  surfaceType: SurfaceMaterialType;
  lateralSlope: number; // camber on round bamboo/logs
  isWet: boolean;
  canyonFloorY: number;
}

export interface BuiltTrack {
  group: THREE.Group;
  isPlankChallenge: boolean;
  isJungleStick: boolean;
  canyonFloorY: number;
  ramps: RampFeature[];
  loops: LoopFeature[];
  hazards: HazardFeature[];
  planks: PlankSegment[];
  coins: CoinItem[];
  coinInstancedMesh: THREE.InstancedMesh;
  checkpoints: number[];
  getBaseRoadY: (z: number) => number;
  sampleSurface: (x: number, z: number) => SurfaceSample;
  updateDynamicObstacles: (elapsed: number, dt: number, bikeZ: number, bikeOnGround: boolean) => void;
  update: (elapsed: number) => void;
  dispose: () => void;
}

export function buildTrack(spec: TrackSpec, textures: ProceduralTexturePack): BuiltTrack {
  if (spec.isJungleStick) {
    return buildJungleStickTrack(spec, textures);
  }
  if (spec.isPlankChallenge) {
    return buildPlankChallengeTrack(spec, textures);
  }
  return buildStandardStuntTrack(spec, textures);
}

// ============================================================================
// 1. NARROW PLANK & STICK MOTO CHALLENGE ("PATLI PATIYAN") TRACK BUILDER
// ============================================================================
function buildPlankChallengeTrack(spec: TrackSpec, textures: ProceduralTexturePack): BuiltTrack {
  const disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[] } = {
    geometries: [],
    materials: [],
  };
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.materials.push(m);
    return m;
  };

  const group = new THREE.Group();
  const canyonFloorY = -32;
  const totalLen = spec.lengthMeters + 160;
  const isBambooBiome = spec.biome === 'plank-sky';

  let seed = isBambooBiome ? 777 : 555;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // PBR Materials with Normal & Roughness Maps
  const woodMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.woodPlankMap,
      normalMap: textures.woodPlankNormal,
      normalScale: new THREE.Vector2(1.5, 1.5),
      roughnessMap: textures.woodPlankRoughness,
      roughness: 0.88,
      metalness: 0.04,
    })
  );

  const bambooMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.bambooMap,
      normalMap: textures.bambooNormal,
      normalScale: new THREE.Vector2(1.6, 1.6),
      roughness: 0.62,
      metalness: 0.06,
    })
  );

  const steelMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.rustedSteelMap,
      normalMap: textures.rustedSteelNormal,
      normalScale: new THREE.Vector2(1.4, 1.4),
      roughnessMap: textures.rustedSteelRoughness,
      roughness: 0.65,
      metalness: 0.78,
    })
  );

  const platformMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.woodPlankMap,
      normalMap: textures.woodPlankNormal,
      color: 0xd6bfa4,
      roughness: 0.82,
      metalness: 0.08,
    })
  );

  const cableMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3f4752,
      roughness: 0.35,
      metalness: 0.85,
    })
  );

  // --- DEEP CANYON RIVER WATER BELOW ---
  const waterGeo = trackGeo(new THREE.PlaneGeometry(360, totalLen + 360));
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: isBambooBiome ? 0x165b6d : 0x1e505e,
      normalMap: textures.waterNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.14,
      metalness: 0.18,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
    })
  );
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(0, canyonFloorY, totalLen * 0.5 - 40);
  waterMesh.receiveShadow = true;
  group.add(waterMesh);

  // --- SUNLIT CANYON CLIFFS & ROCK WALLS ON BOTH SIDES ---
  const cliffMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: isBambooBiome ? textures.alpineGroundMap : textures.canyonGroundMap,
      normalMap: textures.canyonNormal,
      normalScale: new THREE.Vector2(1.8, 1.8),
      roughness: 0.94,
      metalness: 0.03,
    })
  );

  const cliffGeo = trackGeo(new THREE.CylinderGeometry(10, 19, 68, 7));
  const cliffCount = 96;
  const cliffInst = new THREE.InstancedMesh(cliffGeo, cliffMat, cliffCount);
  cliffInst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const cColor = new THREE.Color();

  for (let i = 0; i < cliffCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const cz = (i / cliffCount) * (totalLen + 160) - 60;
    const cx = side * (22 + rand() * 48);
    const s = 0.85 + rand() * 1.45;
    dummy.position.set(cx, canyonFloorY + 26 * s - 8, cz);
    dummy.rotation.set(0, rand() * Math.PI, (rand() - 0.5) * 0.1);
    dummy.scale.set(s, s * (0.9 + rand() * 0.7), s);
    dummy.updateMatrix();
    cliffInst.setMatrixAt(i, dummy.matrix);
    cColor.setHSL(isBambooBiome ? 0.28 : 0.05 + rand() * 0.02, isBambooBiome ? 0.22 : 0.48, 0.42 + rand() * 0.16);
    cliffInst.setColorAt(i, cColor);
  }
  cliffInst.instanceMatrix.needsUpdate = true;
  if (cliffInst.instanceColor) cliffInst.instanceColor.needsUpdate = true;
  cliffInst.computeBoundingSphere();
  group.add(cliffInst);

  // --- MULTI-STAGE SUSPENDED PLANK, STICK & BEAM COURSE ---
  const planks: PlankSegment[] = [];
  const checkpoints: number[] = [];
  const coins: CoinItem[] = [];

  const addSupportPylon = (x: number, yTop: number, z: number) => {
    const h = yTop - canyonFloorY + 2;
    const pylonGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.42, h, 8));
    const pylon = new THREE.Mesh(pylonGeo, steelMat);
    pylon.position.set(x, canyonFloorY + h * 0.5 - 1, z);
    pylon.castShadow = true;
    pylon.receiveShadow = true;
    group.add(pylon);
  };

  // Stage Blueprint: progressive challenge from wide platform -> planks -> bamboo sticks -> steel I-beams -> seesaws -> swinging beams -> jump gaps
  const stagePlan: Array<{
    kind: PlankSegmentKind;
    len: number;
    halfW: number;
    dx: number;
    dy: number;
    gapBefore?: number;
    checkpoint?: boolean;
  }> = isBambooBiome
    ? [
        { kind: 'platform', len: 28, halfW: 2.2, dx: 0, dy: 0 },
        { kind: 'plank', len: 45, halfW: 0.75, dx: 0, dy: 0.5 },
        { kind: 'bamboo', len: 50, halfW: 0.44, dx: 0.9, dy: 0.6 },
        { kind: 'bridge', len: 65, halfW: 0.92, dx: -0.9, dy: -0.4 },
        { kind: 'log-ramp', len: 16, halfW: 0.68, dx: 0, dy: 2.6 },
        { kind: 'platform', len: 26, halfW: 2.0, dx: 0, dy: -1.2, gapBefore: 6.5, checkpoint: true },
        { kind: 'seesaw', len: 30, halfW: 0.68, dx: 0, dy: 0 },
        { kind: 'steel-beam', len: 54, halfW: 0.36, dx: 1.1, dy: 1.1 },
        { kind: 'swing-beam', len: 42, halfW: 0.58, dx: 0, dy: 0 },
        { kind: 'bamboo', len: 56, halfW: 0.38, dx: -1.1, dy: 0.8 },
        { kind: 'platform', len: 26, halfW: 2.0, dx: 0, dy: 0, checkpoint: true },
        { kind: 'plank', len: 52, halfW: 0.42, dx: 0.8, dy: 1.2 },
        { kind: 'log-ramp', len: 18, halfW: 0.65, dx: 0, dy: 3.1 },
        { kind: 'seesaw', len: 34, halfW: 0.62, dx: 0, dy: -0.8, gapBefore: 7.5 },
        { kind: 'swing-beam', len: 46, halfW: 0.52, dx: 0, dy: 0.4 },
        { kind: 'steel-beam', len: 64, halfW: 0.32, dx: -0.8, dy: 0.6 },
        { kind: 'bamboo', len: 58, halfW: 0.36, dx: 0.8, dy: 0.4 },
        { kind: 'platform', len: 28, halfW: 2.1, dx: 0, dy: 0, checkpoint: true },
        { kind: 'plank', len: 68, halfW: 0.38, dx: 0, dy: 1.5 },
        { kind: 'log-ramp', len: 18, halfW: 0.7, dx: 0, dy: 3.2 },
        { kind: 'bridge', len: 70, halfW: 0.85, dx: 0, dy: -1.0, gapBefore: 7.0 },
        { kind: 'steel-beam', len: 60, halfW: 0.34, dx: 0, dy: 0.5 },
        { kind: 'platform', len: 180, halfW: 2.6, dx: 0, dy: 0 },
      ]
    : [
        { kind: 'platform', len: 28, halfW: 2.2, dx: 0, dy: 0 },
        { kind: 'plank', len: 48, halfW: 0.78, dx: 0, dy: 0.8 },
        { kind: 'plank', len: 50, halfW: 0.58, dx: 1.1, dy: 0.5 },
        { kind: 'steel-beam', len: 48, halfW: 0.42, dx: -1.1, dy: 0.9 },
        { kind: 'log-ramp', len: 16, halfW: 0.72, dx: 0, dy: 2.6 },
        { kind: 'platform', len: 26, halfW: 2.0, dx: 0, dy: -1.2, gapBefore: 6.2, checkpoint: true },
        { kind: 'seesaw', len: 30, halfW: 0.68, dx: 0, dy: 0 },
        { kind: 'bamboo', len: 52, halfW: 0.42, dx: 1.0, dy: 1.0 },
        { kind: 'bridge', len: 68, halfW: 0.95, dx: -1.0, dy: -0.5 },
        { kind: 'swing-beam', len: 42, halfW: 0.58, dx: 0, dy: 0.5 },
        { kind: 'platform', len: 26, halfW: 2.0, dx: 0, dy: 0, checkpoint: true },
        { kind: 'plank', len: 54, halfW: 0.44, dx: 0.9, dy: 1.4 },
        { kind: 'steel-beam', len: 52, halfW: 0.36, dx: -0.9, dy: 0.8 },
        { kind: 'log-ramp', len: 17, halfW: 0.68, dx: 0, dy: 2.9 },
        { kind: 'seesaw', len: 32, halfW: 0.62, dx: 0, dy: -0.8, gapBefore: 7.0 },
        { kind: 'bamboo', len: 56, halfW: 0.38, dx: 0.7, dy: 0.6 },
        { kind: 'platform', len: 26, halfW: 2.1, dx: 0, dy: 0, checkpoint: true },
        { kind: 'swing-beam', len: 46, halfW: 0.52, dx: 0, dy: 0.4 },
        { kind: 'plank', len: 62, halfW: 0.36, dx: -0.6, dy: 1.0 },
        { kind: 'log-ramp', len: 16, halfW: 0.72, dx: 0, dy: 2.6 },
        { kind: 'bridge', len: 66, halfW: 0.90, dx: 0, dy: -0.6, gapBefore: 6.5 },
        { kind: 'platform', len: 220, halfW: 2.6, dx: 0, dy: 0 },
      ];

  let curZ = -10;
  let curY = 0;
  let curX = 0;

  stagePlan.forEach((st, idx) => {
    if (st.gapBefore) {
      // Place coins in the mid-air canyon jump arc!
      for (let k = 0; k < 3; k++) {
        coins.push({
          id: `plank-gap-coin-${idx}-${k}`,
          x: curX,
          y: curY + 1.1 + Math.sin(((k + 1) / 4) * Math.PI) * 2.2,
          z: curZ + (k + 1) * (st.gapBefore / 4),
          collected: false,
          meshIndex: coins.length,
        });
      }
      curZ += st.gapBefore;
    }

    const zStart = curZ;
    const zEnd = curZ + st.len;
    const yStart = curY;
    const yEnd = curY + st.dy;
    const xCenter = curX + st.dx;
    const segLen = st.len;
    const midZ = (zStart + zEnd) * 0.5;
    const midY = (yStart + yEnd) * 0.5;
    const pitchAngle = -Math.atan2(yEnd - yStart, segLen);

    let surfaceType: SurfaceMaterialType = 'wood';
    let mesh: THREE.Object3D | undefined;

    if (st.kind === 'platform') {
      surfaceType = 'wood';
      const geo = trackGeo(new THREE.BoxGeometry(st.halfW * 2, 0.55, segLen));
      const m = new THREE.Mesh(geo, platformMat);
      m.position.set(xCenter, midY - 0.275, midZ);
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
      addSupportPylon(xCenter - st.halfW * 0.7, midY - 0.5, zStart + 4);
      addSupportPylon(xCenter + st.halfW * 0.7, midY - 0.5, zEnd - 4);

      if (st.checkpoint) {
        checkpoints.push(midZ);
        const postGeo = trackGeo(new THREE.CylinderGeometry(0.1, 0.1, 4.4, 8));
        const flagGeo = trackGeo(new THREE.BoxGeometry(st.halfW * 2 + 0.5, 0.6, 0.25));
        const flagMat = trackMat(
          new THREE.MeshStandardMaterial({
            color: spec.accentColor,
            emissive: spec.accentColor,
            emissiveIntensity: 0.35,
            roughness: 0.3,
          })
        );
        for (const s of [-1, 1]) {
          const post = new THREE.Mesh(postGeo, steelMat);
          post.position.set(xCenter + s * (st.halfW + 0.1), midY + 2.2, midZ);
          group.add(post);
        }
        const bar = new THREE.Mesh(flagGeo, flagMat);
        bar.position.set(xCenter, midY + 4.3, midZ);
        group.add(bar);
      }
    } else if (st.kind === 'plank' || st.kind === 'log-ramp') {
      surfaceType = 'wood';
      const actualLen = Math.hypot(segLen, yEnd - yStart);
      const geo = trackGeo(new THREE.BoxGeometry(st.halfW * 2, 0.22, actualLen + 0.15));
      const m = new THREE.Mesh(geo, woodMat);
      m.position.set(xCenter, midY - 0.11, midZ);
      m.rotation.x = pitchAngle;
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);

      // Underneath steel truss brace & cross-ties for realistic structure
      const tieGeo = trackGeo(new THREE.BoxGeometry(st.halfW * 2.25, 0.12, 0.22));
      for (let tz = zStart + 3; tz < zEnd - 2; tz += 6) {
        const u = (tz - zStart) / segLen;
        const ty = THREE.MathUtils.lerp(yStart, yEnd, u);
        const tie = new THREE.Mesh(tieGeo, steelMat);
        tie.position.set(xCenter, ty - 0.24, tz);
        group.add(tie);
      }
      if (st.kind === 'plank') {
        addSupportPylon(xCenter, midY - 0.25, midZ);
      }
    } else if (st.kind === 'bamboo') {
      surfaceType = 'bamboo';
      const actualLen = Math.hypot(segLen, yEnd - yStart);
      const r = st.halfW;
      const geo = trackGeo(new THREE.CylinderGeometry(r, r, actualLen + 0.2, 16));
      geo.rotateX(Math.PI / 2);
      const m = new THREE.Mesh(geo, bambooMat);
      // Top of cylinder sits at midY!
      m.position.set(xCenter, midY - r, midZ);
      m.rotation.x = pitchAngle;
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
      addSupportPylon(xCenter, midY - r * 2, midZ);
    } else if (st.kind === 'steel-beam') {
      surfaceType = 'steel';
      const actualLen = Math.hypot(segLen, yEnd - yStart);
      const beamGrp = new THREE.Group();
      beamGrp.position.set(xCenter, midY, midZ);
      beamGrp.rotation.x = pitchAngle;

      // Authentic I-Beam profile: top flange, center web, bottom flange
      const flangeGeo = trackGeo(new THREE.BoxGeometry(st.halfW * 2, 0.09, actualLen + 0.15));
      const webGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.44, actualLen + 0.12));

      const topF = new THREE.Mesh(flangeGeo, steelMat);
      topF.position.y = -0.045;
      topF.castShadow = true;
      topF.receiveShadow = true;
      const web = new THREE.Mesh(webGeo, steelMat);
      web.position.y = -0.26;
      web.castShadow = true;
      const botF = new THREE.Mesh(flangeGeo, steelMat);
      botF.position.y = -0.48;

      beamGrp.add(topF, web, botF);
      group.add(beamGrp);
      addSupportPylon(xCenter, midY - 0.5, midZ);
    } else if (st.kind === 'bridge') {
      surfaceType = 'wood';
      // Wobbly suspension bridge made of individual slats + side cables
      const slatCount = Math.floor(segLen / 1.15);
      const slatGeo = trackGeo(new THREE.BoxGeometry(st.halfW * 2, 0.14, 0.86));
      const postGeo = trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 1.35, 6));
      for (let s = 0; s < slatCount; s++) {
        const u = (s + 0.5) / slatCount;
        const sz = THREE.MathUtils.lerp(zStart, zEnd, u);
        const sag = -Math.sin(u * Math.PI) * 1.1;
        const sy = THREE.MathUtils.lerp(yStart, yEnd, u) + sag;
        const slat = new THREE.Mesh(slatGeo, woodMat);
        slat.position.set(xCenter, sy - 0.07, sz);
        slat.castShadow = true;
        slat.receiveShadow = true;
        group.add(slat);

        if (s % 4 === 0) {
          for (const side of [-1, 1]) {
            const p = new THREE.Mesh(postGeo, woodMat);
            p.position.set(xCenter + side * st.halfW, sy + 0.65, sz);
            group.add(p);
          }
        }
      }
      // Suspension cables
      for (const side of [-1, 1]) {
        const pts = [];
        for (let k = 0; k <= 12; k++) {
          const u = k / 12;
          const sag = -Math.sin(u * Math.PI) * 1.1;
          pts.push(new THREE.Vector3(xCenter + side * st.halfW, THREE.MathUtils.lerp(yStart, yEnd, u) + sag + 1.28, THREE.MathUtils.lerp(zStart, zEnd, u)));
        }
        const cCurve = new THREE.CatmullRomCurve3(pts);
        const cGeo = trackGeo(new THREE.TubeGeometry(cCurve, 24, 0.032, 6, false));
        group.add(new THREE.Mesh(cGeo, cableMat));
      }
    } else if (st.kind === 'seesaw') {
      surfaceType = 'wood';
      const pivotGroup = new THREE.Group();
      pivotGroup.position.set(xCenter, midY, midZ);
      const plankGeo = trackGeo(new THREE.BoxGeometry(st.halfW * 2, 0.24, segLen));
      const plank = new THREE.Mesh(plankGeo, woodMat);
      plank.position.y = -0.12;
      plank.castShadow = true;
      plank.receiveShadow = true;
      pivotGroup.add(plank);

      // Center fulcrum axle & pylon
      const axleGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.18, st.halfW * 2.4, 12));
      axleGeo.rotateZ(Math.PI / 2);
      const axle = new THREE.Mesh(axleGeo, steelMat);
      axle.position.set(xCenter, midY - 0.28, midZ);
      group.add(axle);
      addSupportPylon(xCenter, midY - 0.3, midZ);

      group.add(pivotGroup);
      mesh = pivotGroup;
    } else if (st.kind === 'swing-beam') {
      surfaceType = 'steel';
      const swingGrp = new THREE.Group();
      swingGrp.position.set(xCenter, midY, midZ);
      const beamGeo = trackGeo(new THREE.BoxGeometry(st.halfW * 2, 0.24, segLen));
      const beam = new THREE.Mesh(beamGeo, steelMat);
      beam.position.y = -0.12;
      beam.castShadow = true;
      beam.receiveShadow = true;
      swingGrp.add(beam);

      // Overhead suspension rods rising into canyon mist
      const rodGeo = trackGeo(new THREE.CylinderGeometry(0.035, 0.035, 18, 6));
      for (const szOff of [-segLen * 0.35, segLen * 0.35]) {
        for (const side of [-1, 1]) {
          const rod = new THREE.Mesh(rodGeo, cableMat);
          rod.position.set(side * (st.halfW - 0.05), 9, szOff);
          swingGrp.add(rod);
        }
      }
      group.add(swingGrp);
      mesh = swingGrp;
    }

    // Centerline coins on narrow sticks to reward clean riding!
    if (st.kind !== 'platform' && st.kind !== 'log-ramp' && idx % 2 === 1) {
      for (let c = 0; c < 3; c++) {
        const u = (c + 1) / 4;
        const cz = THREE.MathUtils.lerp(zStart, zEnd, u);
        const cy = THREE.MathUtils.lerp(yStart, yEnd, u) + (st.kind === 'bridge' ? -Math.sin(u * Math.PI) * 1.1 : 0);
        coins.push({
          id: `plank-coin-${idx}-${c}`,
          x: xCenter,
          y: cy + 0.9,
          z: cz,
          collected: false,
          meshIndex: coins.length,
        });
      }
    }

    planks.push({
      id: `plank-${idx}`,
      kind: st.kind,
      zStart,
      zEnd,
      yStart,
      yEnd,
      xCenter,
      halfWidth: st.halfW,
      surfaceType,
      mesh,
      seesawTilt: 0,
      seesawVel: 0,
      swingAmp: st.kind === 'swing-beam' ? 1.65 : 0,
      swingSpeed: st.kind === 'swing-beam' ? 1.15 : 0,
      swingPhase: idx * 1.3,
      currentXCenter: xCenter,
      isCheckpoint: st.checkpoint,
    });

    curZ = zEnd;
    curY = yEnd;
    curX = xCenter;
  });

  // Checkered Finish Arch at spec.lengthMeters
  const finSeg = planks.find((p) => spec.lengthMeters >= p.zStart && spec.lengthMeters <= p.zEnd) ?? planks[planks.length - 1];
  const finY = finSeg ? finSeg.yEnd : 0;
  const finX = finSeg ? finSeg.xCenter : 0;
  const finPillarGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.24, 5.5, 10));
  for (const side of [-1, 1]) {
    const p = new THREE.Mesh(finPillarGeo, steelMat);
    p.position.set(finX + side * 2.8, finY + 2.75, spec.lengthMeters);
    group.add(p);
  }
  const finishBannerGeo = trackGeo(new THREE.BoxGeometry(6.0, 1.2, 0.4));
  const finishBannerMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.checkeredMap, roughness: 0.4 }));
  const finishBanner = new THREE.Mesh(finishBannerGeo, finishBannerMat);
  finishBanner.position.set(finX, finY + 5.4, spec.lengthMeters);
  group.add(finishBanner);

  // Instanced Collectible Coins
  const coinGeo = trackGeo(new THREE.CylinderGeometry(0.5, 0.5, 0.14, 18));
  coinGeo.rotateX(Math.PI / 2);
  const coinMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.35,
      roughness: 0.18,
      metalness: 0.88,
      clearcoat: 0.9,
    })
  );
  const coinInstancedMesh = new THREE.InstancedMesh(coinGeo, coinMat, Math.max(1, coins.length));
  coinInstancedMesh.frustumCulled = false;
  group.add(coinInstancedMesh);

  const getBaseRoadY = (z: number): number => {
    for (const p of planks) {
      if (z >= p.zStart && z <= p.zEnd) {
        const u = (z - p.zStart) / Math.max(0.01, p.zEnd - p.zStart);
        return THREE.MathUtils.lerp(p.yStart, p.yEnd, u);
      }
    }
    return 0;
  };

  const sampleSurface = (x: number, z: number): SurfaceSample => {
    for (const p of planks) {
      if (z >= p.zStart - 0.1 && z <= p.zEnd + 0.1) {
        const segLen = Math.max(0.01, p.zEnd - p.zStart);
        const u = THREE.MathUtils.clamp((z - p.zStart) / segLen, 0, 1);
        const cx = p.currentXCenter;
        const dx = x - cx;
        const onDeck = Math.abs(dx) <= p.halfWidth + 0.08;

        let y = THREE.MathUtils.lerp(p.yStart, p.yEnd, u);
        let slopeAngle = -Math.atan2(p.yEnd - p.yStart, segLen);
        let lateralSlope = 0;

        if (p.kind === 'bridge') {
          const sag = -Math.sin(u * Math.PI) * 1.1;
          const dSagdz = (-Math.cos(u * Math.PI) * Math.PI * 1.1) / segLen;
          y += sag;
          slopeAngle = -Math.atan(dSagdz + (p.yEnd - p.yStart) / segLen);
        } else if (p.kind === 'seesaw') {
          const midZ = (p.zStart + p.zEnd) * 0.5;
          const relZ = z - midZ;
          // Three.js rotation.x = seesawTilt (+tilt lowers +Z end!)
          y += -Math.sin(p.seesawTilt) * relZ;
          slopeAngle = p.seesawTilt;
        } else if (p.kind === 'bamboo' && onDeck) {
          // Cylindrical round bamboo cross-section: slightly curved top!
          const r = p.halfWidth;
          const clampedDx = THREE.MathUtils.clamp(dx, -r * 0.95, r * 0.95);
          const drop = r - Math.sqrt(Math.max(0.001, r * r - clampedDx * clampedDx));
          y -= drop * 0.55;
          lateralSlope = (clampedDx / r) * 0.35;
        }

        return {
          y,
          slopeAngle,
          onRoad: onDeck,
          onRamp: p.kind === 'log-ramp',
          supported: onDeck,
          centerX: cx,
          halfWidth: p.halfWidth,
          surfaceType: p.surfaceType,
          lateralSlope,
          isWet: false,
          canyonFloorY,
        };
      }
    }

    // Over an open canyon gap!
    return {
      y: canyonFloorY,
      slopeAngle: 0,
      onRoad: false,
      onRamp: false,
      supported: false,
      centerX: 0,
      halfWidth: 0,
      surfaceType: 'wood',
      lateralSlope: 0,
      isWet: false,
      canyonFloorY,
    };
  };

  const updateDynamicObstacles = (elapsed: number, dt: number, bikeZ: number, bikeOnGround: boolean) => {
    // Animate river ripples gently
    textures.waterNormal.offset.y = elapsed * 0.035;
    textures.waterNormal.offset.x = Math.sin(elapsed * 0.4) * 0.015;

    for (const p of planks) {
      if (p.kind === 'seesaw' && p.mesh) {
        const midZ = (p.zStart + p.zEnd) * 0.5;
        const bikeOnSeesaw = bikeOnGround && bikeZ >= p.zStart && bikeZ <= p.zEnd;
        let torque = -p.seesawTilt * 2.6; // gentle restoring spring
        if (bikeOnSeesaw) {
          const lever = THREE.MathUtils.clamp((bikeZ - midZ) / ((p.zEnd - p.zStart) * 0.5), -1, 1);
          // Positive lever (front half +Z) pitches +Z end DOWN (+rotation.x)
          torque += lever * 1.45;
        }
        p.seesawVel = (p.seesawVel + torque * dt) * Math.exp(-2.8 * dt);
        p.seesawTilt = THREE.MathUtils.clamp(p.seesawTilt + p.seesawVel * dt, -0.22, 0.22);
        p.mesh.rotation.x = p.seesawTilt;
      } else if (p.kind === 'swing-beam' && p.mesh) {
        p.currentXCenter = p.xCenter + Math.sin(elapsed * p.swingSpeed + p.swingPhase) * p.swingAmp;
        p.mesh.position.x = p.currentXCenter;
      }
    }
  };

  const coinDummy = new THREE.Object3D();
  const update = (elapsed: number) => {
    for (let i = 0; i < coins.length; i++) {
      const c = coins[i];
      if (c.collected) {
        coinDummy.position.set(0, -500, 0);
        coinDummy.scale.setScalar(0.001);
      } else {
        coinDummy.position.set(c.x, c.y + Math.sin(elapsed * 3.5 + i) * 0.16, c.z);
        coinDummy.rotation.set(0, elapsed * 2.8 + i * 0.4, 0);
        coinDummy.scale.setScalar(1);
      }
      coinDummy.updateMatrix();
      coinInstancedMesh.setMatrixAt(i, coinDummy.matrix);
    }
    coinInstancedMesh.instanceMatrix.needsUpdate = true;
  };

  update(0);

  return {
    group,
    isPlankChallenge: true,
    isJungleStick: false,
    canyonFloorY,
    ramps: [],
    loops: [],
    hazards: [],
    planks,
    coins,
    coinInstancedMesh,
    checkpoints,
    getBaseRoadY,
    sampleSurface,
    updateDynamicObstacles,
    update,
    dispose: () => {
      disposables.geometries.forEach((g) => g.dispose());
      disposables.materials.forEach((m) => m.dispose());
    },
  };
}

// ============================================================================
// 2. STANDARD STUNT HIGHWAY TRACK BUILDER (WITH UPGRADED PBR NORMAL MAPS)
// ============================================================================
function buildStandardStuntTrack(spec: TrackSpec, textures: ProceduralTexturePack): BuiltTrack {
  const disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[] } = {
    geometries: [],
    materials: [],
  };
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.materials.push(m);
    return m;
  };

  const group = new THREE.Group();
  const roadHalfW = 7.2;
  const totalLen = spec.lengthMeters + 260;

  let seed = spec.biome === 'canyon' ? 101 : spec.biome === 'alpine' ? 202 : 303;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const getBaseRoadY = (z: number): number => {
    if (z < 40) return 0;
    const t = z - 40;
    if (spec.biome === 'canyon') {
      return Math.sin(t * 0.011) * 2.2 + Math.sin(t * 0.027) * 0.9;
    }
    if (spec.biome === 'alpine') {
      return Math.sin(t * 0.009) * 4.5 + Math.cos(t * 0.021) * 1.4 - 1.4;
    }
    return Math.sin(t * 0.008) * 1.8 + Math.sin(t * 0.024) * 0.6;
  };

  // Road ribbon with wet/weathered asphalt normal & roughness maps
  const segLen = 4;
  const zStart = -40;
  const segCount = Math.ceil((totalLen - zStart) / segLen);
  const roadVerts: number[] = [];
  const roadUvs: number[] = [];
  const roadIndices: number[] = [];

  for (let i = 0; i <= segCount; i++) {
    const z = zStart + i * segLen;
    const y = getBaseRoadY(z);
    roadVerts.push(-roadHalfW, y + 0.03, z);
    roadVerts.push(roadHalfW, y + 0.03, z);
    const v = z / 16;
    roadUvs.push(0, v);
    roadUvs.push(1, v);

    if (i < segCount) {
      const idx = i * 2;
      roadIndices.push(idx, idx + 2, idx + 1);
      roadIndices.push(idx + 1, idx + 2, idx + 3);
    }
  }

  const roadGeo = trackGeo(new THREE.BufferGeometry());
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadVerts, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUvs, 2));
  roadGeo.setIndex(roadIndices);
  roadGeo.computeVertexNormals();

  const roadMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.asphaltMap,
      normalMap: textures.asphaltNormal,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughnessMap: textures.asphaltRoughness,
      color: 0xffffff,
      roughness: 0.72,
      metalness: 0.12,
    })
  );
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  // Terrain skirt
  const terrainW = 420;
  const terrainVerts: number[] = [];
  const terrainUvs: number[] = [];
  const terrainIndices: number[] = [];
  const xSamples = [-210, -85, -32, -10, 10, 32, 85, 210];
  const terrainZStep = 12;
  const tSegCount = Math.ceil((totalLen - zStart) / terrainZStep);

  for (let iz = 0; iz <= tSegCount; iz++) {
    const z = zStart + iz * terrainZStep;
    const roadY = getBaseRoadY(z);
    for (let ix = 0; ix < xSamples.length; ix++) {
      const x = xSamples[ix];
      const absX = Math.abs(x);
      let y = roadY - 0.15;
      if (absX > 12) {
        const ridge = Math.sin(z * 0.03 + ix * 1.7) * 3.5 + Math.cos(z * 0.015 - ix) * 2.5;
        const slope = spec.biome === 'canyon' ? (absX > 60 ? 18 : 2.2) : spec.biome === 'alpine' ? absX * 0.22 : 0.4;
        y += slope + (absX > 20 ? ridge : 0);
      }
      terrainVerts.push(x, y, z);
      terrainUvs.push((x + terrainW * 0.5) / 14, z / 14);
    }
    if (iz < tSegCount) {
      const row = iz * xSamples.length;
      const nextRow = (iz + 1) * xSamples.length;
      for (let ix = 0; ix < xSamples.length - 1; ix++) {
        terrainIndices.push(row + ix, nextRow + ix, row + ix + 1);
        terrainIndices.push(row + ix + 1, nextRow + ix, nextRow + ix + 1);
      }
    }
  }

  const terrainGeo = trackGeo(new THREE.BufferGeometry());
  terrainGeo.setAttribute('position', new THREE.Float32BufferAttribute(terrainVerts, 3));
  terrainGeo.setAttribute('uv', new THREE.Float32BufferAttribute(terrainUvs, 2));
  terrainGeo.setIndex(terrainIndices);
  terrainGeo.computeVertexNormals();

  const terrainMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: spec.biome === 'canyon' ? textures.canyonGroundMap : textures.alpineGroundMap,
      normalMap: spec.biome === 'canyon' ? textures.canyonNormal : undefined,
      color: spec.biome === 'metro' ? 0x262c38 : 0xffffff,
      roughness: 0.94,
      metalness: 0.02,
    })
  );
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // Guardrails
  const curbGeo = trackGeo(new THREE.BoxGeometry(0.45, 0.55, 8));
  const curbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: spec.biome === 'canyon' ? 0xd97706 : spec.biome === 'alpine' ? 0x94a3b8 : 0xfacc15,
      roughness: 0.55,
      metalness: 0.3,
    })
  );
  const curbCount = Math.floor((spec.lengthMeters + 60) / 16) * 2;
  const curbInst = new THREE.InstancedMesh(curbGeo, curbMat, curbCount);
  curbInst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  let curbIdx = 0;
  for (let z = 0; z < spec.lengthMeters + 40; z += 16) {
    const y = getBaseRoadY(z);
    for (const side of [-1, 1]) {
      if (curbIdx < curbCount) {
        dummy.position.set(side * (roadHalfW + 0.35), y + 0.25, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        curbInst.setMatrixAt(curbIdx++, dummy.matrix);
      }
    }
  }
  curbInst.instanceMatrix.needsUpdate = true;
  curbInst.computeBoundingSphere();
  group.add(curbInst);

  const ramps: RampFeature[] = [];
  const loops: LoopFeature[] = [];
  const hazards: HazardFeature[] = [];
  const coins: CoinItem[] = [];

  const rampMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.rampStripeMap,
      color: 0xffffff,
      roughness: 0.52,
      metalness: 0.25,
    })
  );
  const steelMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.rustedSteelMap,
      normalMap: textures.rustedSteelNormal,
      roughness: 0.45,
      metalness: 0.78,
    })
  );

  const addRampMesh = (ramp: RampFeature) => {
    const w = ramp.xMax - ramp.xMin;
    const len = ramp.zEnd - ramp.zStart;
    const cx = (ramp.xMin + ramp.xMax) * 0.5;
    const baseY0 = getBaseRoadY(ramp.zStart);
    const baseY1 = getBaseRoadY(ramp.zEnd);

    if (ramp.kind === 'kicker') {
      const shape = new THREE.Shape();
      shape.moveTo(0, 0);
      shape.lineTo(len, 0);
      shape.lineTo(len, ramp.height);
      shape.closePath();

      const rGeo = trackGeo(new THREE.ExtrudeGeometry(shape, { depth: w, bevelEnabled: false }));
      rGeo.translate(0, 0, -w / 2);
      rGeo.rotateY(-Math.PI / 2);
      const mesh = new THREE.Mesh(rGeo, rampMat);
      mesh.position.set(cx, (baseY0 + baseY1) * 0.5, ramp.zStart);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    } else {
      const deckLen = len * 0.45;
      const slopeLen = (len - deckLen) * 0.5;
      const shape = new THREE.Shape();
      shape.moveTo(0, 0);
      shape.lineTo(len, 0);
      shape.lineTo(len - slopeLen, ramp.height);
      shape.lineTo(slopeLen, ramp.height);
      shape.closePath();

      const rGeo = trackGeo(new THREE.ExtrudeGeometry(shape, { depth: w, bevelEnabled: false }));
      rGeo.translate(0, 0, -w / 2);
      rGeo.rotateY(-Math.PI / 2);
      const mesh = new THREE.Mesh(rGeo, rampMat);
      mesh.position.set(cx, (baseY0 + baseY1) * 0.5, ramp.zStart);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
  };

  const addLoopMesh = (loop: LoopFeature) => {
    const baseY = getBaseRoadY(loop.zCenter);
    const width = loop.xMax - loop.xMin;
    const cx = (loop.xMin + loop.xMax) * 0.5;
    const segments = 44;

    const segArc = (Math.PI * 2 * loop.radius) / segments;
    const segGeo = trackGeo(new THREE.BoxGeometry(width, 0.28, segArc + 0.12));
    const railGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.75, segArc + 0.14));

    for (let i = 0; i < segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      const py = baseY + loop.radius * (1 - Math.cos(a));
      const pz = loop.zCenter + loop.radius * Math.sin(a);

      const deck = new THREE.Mesh(segGeo, rampMat);
      const spiralOffset = ((i / segments) - 0.5) * 1.4;
      deck.position.set(cx + spiralOffset, py, pz);
      deck.rotation.x = -a;
      deck.castShadow = true;
      deck.receiveShadow = true;
      group.add(deck);

      for (const side of [-1, 1]) {
        const rail = new THREE.Mesh(railGeo, steelMat);
        rail.position.set(cx + spiralOffset + side * (width * 0.5 + 0.08), py, pz);
        rail.rotation.x = -a;
        group.add(rail);
      }
    }

    const towerGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.34, loop.radius * 2.1, 8));
    for (const side of [-1, 1]) {
      const tower = new THREE.Mesh(towerGeo, steelMat);
      tower.position.set(cx + side * (width * 0.5 + 0.9), baseY + loop.radius, loop.zCenter);
      tower.castShadow = true;
      group.add(tower);
    }
  };

  const featureSpots = spec.biome === 'canyon'
    ? [120, 260, 420, 580, 760, 940, 1120, 1300, 1460]
    : spec.biome === 'alpine'
    ? [120, 270, 430, 620, 810, 1000, 1210, 1420, 1620, 1770]
    : [130, 290, 470, 660, 860, 1080, 1300, 1520, 1740, 1960];

  featureSpots.forEach((zPos, idx) => {
    if (idx === 3 || idx === 7) {
      const loop: LoopFeature = {
        id: `loop-${idx}`,
        zCenter: zPos,
        radius: 10.5,
        xMin: -3.2,
        xMax: 3.2,
      };
      loops.push(loop);
      addLoopMesh(loop);

      for (let c = 2; c <= 6; c++) {
        const ang = (c / 8) * Math.PI * 2;
        const baseY = getBaseRoadY(zPos);
        coins.push({
          id: `coin-loop-${idx}-${c}`,
          x: ((c / 8) - 0.5) * 1.4,
          y: baseY + loop.radius * (1 - Math.cos(ang)) + 0.9,
          z: zPos + loop.radius * Math.sin(ang),
          collected: false,
          meshIndex: coins.length,
        });
      }
    } else if (idx % 2 === 0) {
      const laneOffset = idx % 4 === 0 ? 0 : idx % 4 === 2 ? -2.2 : 2.2;
      const ramp: RampFeature = {
        id: `ramp-${idx}`,
        zStart: zPos,
        zEnd: zPos + 14,
        xMin: laneOffset - 2.9,
        xMax: laneOffset + 2.9,
        height: 3.1 + (idx % 3) * 0.55,
        kind: 'kicker',
      };
      ramps.push(ramp);
      addRampMesh(ramp);

      const baseY = getBaseRoadY(zPos + 14);
      for (let k = 0; k < 4; k++) {
        coins.push({
          id: `coin-air-${idx}-${k}`,
          x: laneOffset,
          y: baseY + ramp.height + 1.2 + Math.sin(((k + 1) / 5) * Math.PI) * 3.8,
          z: zPos + 16 + k * 4.5,
          collected: false,
          meshIndex: coins.length,
        });
      }
    } else {
      const ramp: RampFeature = {
        id: `table-${idx}`,
        zStart: zPos,
        zEnd: zPos + 24,
        xMin: -3.8,
        xMax: 3.8,
        height: 2.5,
        kind: 'tabletop',
      };
      ramps.push(ramp);
      addRampMesh(ramp);

      const baseY = getBaseRoadY(zPos + 12);
      for (let k = 0; k < 3; k++) {
        coins.push({
          id: `coin-tab-${idx}-${k}`,
          x: (k - 1) * 1.8,
          y: baseY + ramp.height + 1.1,
          z: zPos + 12,
          collected: false,
          meshIndex: coins.length,
        });
      }
    }

    for (let g = 0; g < 3; g++) {
      const cz = zPos - 55 + g * 12;
      const cx = Math.sin(idx + g) * 3.4;
      coins.push({
        id: `coin-g-${idx}-${g}`,
        x: cx,
        y: getBaseRoadY(cz) + 0.9,
        z: cz,
        collected: false,
        meshIndex: coins.length,
      });
    }
  });

  // Hazards
  const barrierGeo = trackGeo(new THREE.BoxGeometry(2.2, 0.85, 0.9));
  const barrierMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.45, metalness: 0.15 }));
  const hazardZSpots = [195, 345, 510, 690, 860, 1040, 1220, 1390, 1560, 1820];
  hazardZSpots.forEach((hz, i) => {
    if (hz >= spec.lengthMeters - 80) return;
    const hx = i % 2 === 0 ? -4.2 : 4.2;
    const hy = getBaseRoadY(hz);
    const mesh = new THREE.Mesh(barrierGeo, barrierMat);
    mesh.position.set(hx, hy + 0.43, hz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    hazards.push({
      id: `haz-${i}`,
      x: hx,
      z: hz,
      halfW: 1.1,
      halfD: 0.5,
      height: 0.85,
    });
  });

  // Coins
  const coinGeo = trackGeo(new THREE.CylinderGeometry(0.55, 0.55, 0.14, 18));
  coinGeo.rotateX(Math.PI / 2);
  const coinMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.35,
      roughness: 0.18,
      metalness: 0.88,
      clearcoat: 0.9,
    })
  );
  const coinInstancedMesh = new THREE.InstancedMesh(coinGeo, coinMat, Math.max(1, coins.length));
  coinInstancedMesh.frustumCulled = false;
  group.add(coinInstancedMesh);

  // Checkpoints & Finish
  const checkpoints: number[] = [];
  const cpStep = 450;
  const cpPillarGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.28, 6.2, 12));
  const cpBarGeo = trackGeo(new THREE.BoxGeometry(roadHalfW * 2 + 1.4, 0.9, 0.6));
  const cpMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: spec.accentColor,
      emissive: spec.accentColor,
      emissiveIntensity: 0.25,
      roughness: 0.3,
      metalness: 0.6,
    })
  );

  for (let cz = cpStep; cz < spec.lengthMeters - 150; cz += cpStep) {
    checkpoints.push(cz);
    const cy = getBaseRoadY(cz);
    for (const side of [-1, 1]) {
      const p = new THREE.Mesh(cpPillarGeo, steelMat);
      p.position.set(side * (roadHalfW + 0.5), cy + 3.1, cz);
      p.castShadow = true;
      group.add(p);
    }
    const bar = new THREE.Mesh(cpBarGeo, cpMat);
    bar.position.set(0, cy + 6.0, cz);
    group.add(bar);
  }

  const finZ = spec.lengthMeters;
  const finY = getBaseRoadY(finZ);
  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(cpPillarGeo, steelMat);
    pillar.position.set(side * (roadHalfW + 0.6), finY + 3.2, finZ);
    pillar.castShadow = true;
    group.add(pillar);
  }
  const finishBannerGeo = trackGeo(new THREE.BoxGeometry(roadHalfW * 2 + 1.6, 1.5, 0.5));
  const finishBannerMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.checkeredMap, roughness: 0.4 }));
  const finishBanner = new THREE.Mesh(finishBannerGeo, finishBannerMat);
  finishBanner.position.set(0, finY + 6.2, finZ);
  group.add(finishBanner);

  // Biome scenery
  if (spec.biome === 'canyon') {
    const mesaGeo = trackGeo(new THREE.CylinderGeometry(4.5, 8.5, 16, 7));
    const mesaMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.canyonGroundMap,
        normalMap: textures.canyonNormal,
        color: 0xd98062,
        roughness: 0.92,
      })
    );
    const mesaCount = 90;
    const mesas = new THREE.InstancedMesh(mesaGeo, mesaMat, mesaCount);
    const color = new THREE.Color();
    for (let i = 0; i < mesaCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const mz = (i / mesaCount) * totalLen - 40;
      const mx = side * (22 + rand() * 75);
      const my = getBaseRoadY(mz) + 5;
      const s = 0.75 + rand() * 1.8;
      dummy.position.set(mx, my, mz);
      dummy.rotation.set(0, rand() * Math.PI, 0);
      dummy.scale.set(s, s * (0.8 + rand() * 0.9), s);
      dummy.updateMatrix();
      mesas.setMatrixAt(i, dummy.matrix);
      color.setHSL(0.05 + rand() * 0.03, 0.55, 0.38 + rand() * 0.14);
      mesas.setColorAt(i, color);
    }
    mesas.instanceMatrix.needsUpdate = true;
    if (mesas.instanceColor) mesas.instanceColor.needsUpdate = true;
    mesas.computeBoundingSphere();
    group.add(mesas);
  } else if (spec.biome === 'alpine') {
    const treeCount = 160;
    const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.42, 3.2, 6));
    const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x452715, roughness: 0.9 }));
    const foliageGeo = trackGeo(new THREE.ConeGeometry(2.3, 6.8, 7));
    const foliageMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x244c2e, roughness: 0.85 }));

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const foliage = new THREE.InstancedMesh(foliageGeo, foliageMat, treeCount);
    const color = new THREE.Color();

    for (let i = 0; i < treeCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const tz = (i / treeCount) * totalLen - 30;
      const tx = side * (12 + rand() * 55);
      const ty = getBaseRoadY(tz) + (Math.abs(tx) - 12) * 0.15;
      const sc = 0.85 + rand() * 0.45;

      dummy.position.set(tx, ty + 1.5 * sc, tz);
      dummy.rotation.set(0, rand() * Math.PI, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, ty + 5.1 * sc, tz);
      dummy.updateMatrix();
      foliage.setMatrixAt(i, dummy.matrix);

      color.setHSL(0.34 + rand() * 0.05, 0.42, 0.18 + rand() * 0.1);
      foliage.setColorAt(i, color);
    }
    trunks.instanceMatrix.needsUpdate = true;
    foliage.instanceMatrix.needsUpdate = true;
    if (foliage.instanceColor) foliage.instanceColor.needsUpdate = true;
    trunks.computeBoundingSphere();
    foliage.computeBoundingSphere();
    group.add(trunks, foliage);
  } else {
    const bldgCount = 110;
    const bldgGeo = trackGeo(new THREE.BoxGeometry(10, 32, 10));
    const bldgMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.65 }));
    const bldgs = new THREE.InstancedMesh(bldgGeo, bldgMat, bldgCount);
    const color = new THREE.Color();
    for (let i = 0; i < bldgCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const bz = (i / bldgCount) * totalLen - 30;
      const bx = side * (22 + rand() * 58);
      const hScale = 0.7 + rand() * 2.1;
      const by = getBaseRoadY(bz) + 16 * hScale - 2;
      dummy.position.set(bx, by, bz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.85 + rand() * 0.6, hScale, 0.85 + rand() * 0.6);
      dummy.updateMatrix();
      bldgs.setMatrixAt(i, dummy.matrix);
      color.setHSL(0.6 + rand() * 0.06, 0.3, 0.22 + rand() * 0.15);
      bldgs.setColorAt(i, color);
    }
    bldgs.instanceMatrix.needsUpdate = true;
    if (bldgs.instanceColor) bldgs.instanceColor.needsUpdate = true;
    bldgs.computeBoundingSphere();
    group.add(bldgs);
  }

  const sampleSurface = (x: number, z: number): SurfaceSample => {
    const baseY = getBaseRoadY(z);
    const baseNextY = getBaseRoadY(z + 0.5);
    let slopeAngle = -Math.atan2(baseNextY - baseY, 0.5);
    let y = baseY;
    const onRoad = Math.abs(x) <= roadHalfW;
    let onRamp = false;

    if (!onRoad) {
      const offDist = Math.abs(x) - roadHalfW;
      y -= Math.min(1.5, offDist * 0.04);
    }

    for (const r of ramps) {
      if (z >= r.zStart && z <= r.zEnd && x >= r.xMin && x <= r.xMax) {
        const len = r.zEnd - r.zStart;
        const u = (z - r.zStart) / len;
        let rampH = 0;
        let dHdz = 0;
        if (r.kind === 'kicker') {
          rampH = r.height * Math.pow(u, 1.35);
          dHdz = (r.height * 1.35 * Math.pow(Math.max(0.01, u), 0.35)) / len;
        } else {
          if (u < 0.275) {
            const k = u / 0.275;
            rampH = r.height * k;
            dHdz = r.height / (len * 0.275);
          } else if (u <= 0.725) {
            rampH = r.height;
            dHdz = 0;
          } else {
            const k = (1 - u) / 0.275;
            rampH = r.height * k;
            dHdz = -r.height / (len * 0.275);
          }
        }
        y = baseY + rampH;
        slopeAngle = -Math.atan(dHdz);
        onRamp = true;
        break;
      }
    }

    return {
      y,
      slopeAngle,
      onRoad,
      onRamp,
      supported: true,
      centerX: 0,
      halfWidth: roadHalfW,
      surfaceType: onRoad ? 'asphalt' : 'dirt',
      lateralSlope: 0,
      isWet: false,
      canyonFloorY: -15,
    };
  };

  const coinDummy = new THREE.Object3D();
  const update = (elapsed: number) => {
    for (let i = 0; i < coins.length; i++) {
      const c = coins[i];
      if (c.collected) {
        coinDummy.position.set(0, -500, 0);
        coinDummy.scale.setScalar(0.001);
      } else {
        coinDummy.position.set(c.x, c.y + Math.sin(elapsed * 3.5 + i) * 0.16, c.z);
        coinDummy.rotation.set(0, elapsed * 2.8 + i * 0.4, 0);
        coinDummy.scale.setScalar(1);
      }
      coinDummy.updateMatrix();
      coinInstancedMesh.setMatrixAt(i, coinDummy.matrix);
    }
    coinInstancedMesh.instanceMatrix.needsUpdate = true;
  };

  update(0);

  return {
    group,
    isPlankChallenge: false,
    isJungleStick: false,
    canyonFloorY: -15,
    ramps,
    loops,
    hazards,
    planks: [],
    coins,
    coinInstancedMesh,
    checkpoints,
    getBaseRoadY,
    sampleSurface,
    updateDynamicObstacles: () => {},
    update,
    dispose: () => {
      disposables.geometries.forEach((g) => g.dispose());
      disposables.materials.forEach((m) => m.dispose());
    },
  };
}
