import * as THREE from 'three';
import { SurfaceMaterialType, TrackSpec } from '../types/game';
import { ProceduralTexturePack } from './textures';
import type { BuiltTrack, CoinItem, PlankSegment, SurfaceSample } from './TrackBuilder';

interface JungleBranch {
  id: string;
  kind: 'tree-platform' | 'thin-stick' | 'moss-branch' | 'bamboo-pole' | 'rope-bridge' | 'broken-ramp';
  zStart: number;
  zEnd: number;
  yStart: number;
  yEnd: number;
  xStart: number;
  xEnd: number;
  curveMidOffset: number;
  curveWobble: number;
  halfWidth: number;
  surfaceType: SurfaceMaterialType;
  isWet: boolean;
  isRound: boolean;
  maxFlex: number;
  flexOffset: number;
  flexVel: number;
  sagAmount: number;
  mesh?: THREE.Object3D;
  isCheckpoint?: boolean;
  evalCenterX: (u: number) => number;
  evalBaseY: (u: number) => number;
}

export function buildJungleStickTrack(spec: TrackSpec, textures: ProceduralTexturePack): BuiltTrack {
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
  const jungleFloorY = -28;
  const totalLen = spec.lengthMeters + 160;
  const isWaterfallTrack = spec.biome === 'jungle-waterfall';

  let seed = isWaterfallTrack ? 913 : 421;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // --- PBR JUNGLE MATERIALS ---
  const barkMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.barkMap,
      normalMap: textures.barkNormal,
      normalScale: new THREE.Vector2(1.9, 1.9),
      roughness: 0.92,
      metalness: 0.02,
    })
  );

  const dryStickMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.barkMap,
      normalMap: textures.barkNormal,
      normalScale: new THREE.Vector2(1.75, 1.75),
      color: 0xd4b698,
      roughness: 0.88,
      metalness: 0.03,
    })
  );

  const mossBarkMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.mossBarkMap,
      normalMap: textures.mossBarkNormal,
      normalScale: new THREE.Vector2(1.65, 1.65),
      roughness: 0.78,
      metalness: 0.04,
    })
  );

  const wetMossMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: textures.mossBarkMap,
      normalMap: textures.mossBarkNormal,
      normalScale: new THREE.Vector2(1.5, 1.5),
      roughness: 0.24,
      metalness: 0.06,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
    })
  );

  const bambooMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.bambooMap,
      normalMap: textures.bambooNormal,
      normalScale: new THREE.Vector2(1.6, 1.6),
      roughness: 0.56,
      metalness: 0.05,
    })
  );

  const platformMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.woodPlankMap,
      normalMap: textures.woodPlankNormal,
      color: 0xcaa982,
      roughness: 0.84,
      metalness: 0.04,
    })
  );

  const ropeMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.ropeMap,
      roughness: 0.92,
      metalness: 0.02,
    })
  );

  const vineMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x355c24,
      roughness: 0.78,
      metalness: 0.03,
    })
  );

  const leafMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.leafFoliageMap,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.72,
      metalness: 0.02,
    })
  );

  // --- FLOWING JUNGLE RIVER & LUSH MOSSY BANKS FAR BELOW ---
  const riverGeo = trackGeo(new THREE.PlaneGeometry(60, totalLen + 360));
  riverGeo.rotateX(-Math.PI / 2);
  const riverMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: isWaterfallTrack ? 0x135a5a : 0x164a46,
      normalMap: textures.waterNormal,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughness: 0.12,
      metalness: 0.15,
      clearcoat: 0.92,
      clearcoatRoughness: 0.08,
    })
  );
  const riverMesh = new THREE.Mesh(riverGeo, riverMat);
  riverMesh.position.set(0, jungleFloorY, totalLen * 0.5 - 40);
  riverMesh.receiveShadow = true;
  group.add(riverMesh);

  const bankMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.alpineGroundMap,
      normalMap: textures.canyonNormal,
      color: 0x36522e,
      roughness: 0.94,
    })
  );
  const bankGeo = trackGeo(new THREE.BoxGeometry(110, 6, totalLen + 360));
  for (const side of [-1, 1]) {
    const bank = new THREE.Mesh(bankGeo, bankMat);
    bank.position.set(side * 68, jungleFloorY - 1.5, totalLen * 0.5 - 40);
    bank.rotation.z = -side * 0.08;
    bank.receiveShadow = true;
    group.add(bank);
  }

  // --- TOWERING ANCIENT JUNGLE TREES & CANOPY ARCHES ---
  const trunkGeo = trackGeo(new THREE.CylinderGeometry(1.15, 2.5, 76, 8));
  const treeCount = 86;
  const trunkInst = new THREE.InstancedMesh(trunkGeo, barkMat, treeCount);
  trunkInst.castShadow = true;
  trunkInst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const treeColor = new THREE.Color();
  const treePositions: Array<{ x: number; z: number; h: number }> = [];

  for (let i = 0; i < treeCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const tz = (i / treeCount) * (totalLen + 140) - 50;
    const tx = side * (9.5 + rand() * 34);
    const scale = 0.8 + rand() * 1.1;
    dummy.position.set(tx, jungleFloorY + 34 * scale - 4, tz);
    dummy.rotation.set((rand() - 0.5) * 0.08, rand() * Math.PI * 2, (rand() - 0.5) * 0.08);
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);
    treeColor.setHSL(0.07 + rand() * 0.03, 0.25, 0.65 + rand() * 0.25);
    trunkInst.setColorAt(i, treeColor);
    if (Math.abs(tx) < 26) {
      treePositions.push({ x: tx, z: tz, h: 12 + rand() * 14 });
    }
  }
  trunkInst.instanceMatrix.needsUpdate = true;
  if (trunkInst.instanceColor) trunkInst.instanceColor.needsUpdate = true;
  group.add(trunkInst);

  // Dense canopy foliage crowns casting dappled forest light
  const fernCardGeo = trackGeo(new THREE.PlaneGeometry(3.8, 3.8));
  const canopyCount = 260;
  const canopyInst = new THREE.InstancedMesh(fernCardGeo, leafMat, canopyCount);
  canopyInst.castShadow = true;
  for (let i = 0; i < canopyCount; i++) {
    const z = (i / canopyCount) * (totalLen + 120) - 40;
    const x = (rand() - 0.5) * 44;
    const y = 13 + rand() * 14;
    const s = 1.6 + rand() * 2.2;
    dummy.position.set(x, y, z);
    dummy.rotation.set(-Math.PI * 0.42 + (rand() - 0.5) * 0.35, rand() * Math.PI * 2, (rand() - 0.5) * 0.4);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    canopyInst.setMatrixAt(i, dummy.matrix);
    treeColor.setHSL(0.26 + rand() * 0.07, 0.52, 0.48 + rand() * 0.25);
    canopyInst.setColorAt(i, treeColor);
  }
  canopyInst.instanceMatrix.needsUpdate = true;
  if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
  group.add(canopyInst);

  // Dense ferns & tropical undergrowth along riverbanks and ravine ledges
  const groundFernCount = 300;
  const groundFernInst = new THREE.InstancedMesh(fernCardGeo, leafMat, groundFernCount);
  groundFernInst.receiveShadow = true;
  for (let i = 0; i < groundFernCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const fz = (i / groundFernCount) * (totalLen + 120) - 40;
    const fx = side * (12 + rand() * 28);
    const s = 0.8 + rand() * 1.1;
    dummy.position.set(fx, jungleFloorY + 1.5 * s, fz);
    dummy.rotation.set(-0.35 + rand() * 0.4, rand() * Math.PI * 2, (rand() - 0.5) * 0.3);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    groundFernInst.setMatrixAt(i, dummy.matrix);
    treeColor.setHSL(0.28 + rand() * 0.06, 0.55, 0.52 + rand() * 0.22);
    groundFernInst.setColorAt(i, treeColor);
  }
  groundFernInst.instanceMatrix.needsUpdate = true;
  if (groundFernInst.instanceColor) groundFernInst.instanceColor.needsUpdate = true;
  group.add(groundFernInst);

  // Mossy boulders scattered along the riverbanks
  const boulderGeo = trackGeo(new THREE.DodecahedronGeometry(2.4, 1));
  const boulderCount = 72;
  const boulderInst = new THREE.InstancedMesh(boulderGeo, mossBarkMat, boulderCount);
  boulderInst.receiveShadow = true;
  for (let i = 0; i < boulderCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const bz = (i / boulderCount) * (totalLen + 100) - 30;
    const bx = side * (9 + rand() * 18);
    const s = 0.6 + rand() * 1.4;
    dummy.position.set(bx, jungleFloorY + s * 0.6, bz);
    dummy.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    dummy.scale.set(s * 1.2, s * 0.75, s);
    dummy.updateMatrix();
    boulderInst.setMatrixAt(i, dummy.matrix);
  }
  boulderInst.instanceMatrix.needsUpdate = true;
  group.add(boulderInst);

  // Swaying hanging jungle vines
  const vineMeshes: Array<{ mesh: THREE.Mesh; phase: number }> = [];
  const vineGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.022, 16, 6));
  vineGeo.translate(0, -8, 0);
  for (let i = 0; i < 42; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const vz = 16 + i * (totalLen / 44) + rand() * 8;
    const vx = side * (3.8 + rand() * 6.5); // safe clear lateral margin beside bike path
    const vy = 14 + rand() * 7;
    const vine = new THREE.Mesh(vineGeo, vineMat);
    vine.position.set(vx, vy, vz);
    group.add(vine);
    vineMeshes.push({ mesh: vine, phase: rand() * Math.PI * 2 });
  }

  // Volumetric sunbeams (god rays) filtering through jungle canopy
  const rayMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: textures.godRayMap,
      transparent: true,
      opacity: isWaterfallTrack ? 0.42 : 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const rayGeo = trackGeo(new THREE.PlaneGeometry(8.5, 42));
  for (let r = 0; r < 22; r++) {
    const rz = 25 + r * (totalLen / 23);
    const rx = (rand() - 0.5) * 14;
    const ray = new THREE.Mesh(rayGeo, rayMat);
    ray.position.set(rx, 10, rz);
    ray.rotation.set(0.18, rand() * Math.PI, -0.34);
    group.add(ray);
  }

  // --- BUILD ULTRA-THIN JUNGLE STICKS, BRANCHES, Y-SPLITS & ROPE BRIDGES ---
  const branches: JungleBranch[] = [];
  const checkpoints: number[] = [];
  const coins: CoinItem[] = [];
  const waterfallSheets: THREE.Mesh[] = [];

  const waterfallMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xbef6ff,
      normalMap: textures.waterNormal,
      transparent: true,
      opacity: 0.72,
      roughness: 0.1,
      clearcoat: 1.0,
    })
  );

  const addWaterfallCascade = (zCenter: number, yRef: number, side: number) => {
    const wfGeo = trackGeo(new THREE.PlaneGeometry(9.5, 44));
    const wf = new THREE.Mesh(wfGeo, waterfallMat);
    wf.position.set(side * 14.5, yRef - 6, zCenter);
    wf.rotation.y = -side * Math.PI * 0.46;
    group.add(wf);
    waterfallSheets.push(wf);
  };

  const addTreeAnchorTrunk = (x: number, yTop: number, z: number, radius = 1.65) => {
    const h = yTop - jungleFloorY + 2;
    const tGeo = trackGeo(new THREE.CylinderGeometry(radius * 0.78, radius * 1.32, h, 10));
    const trunk = new THREE.Mesh(tGeo, barkMat);
    trunk.position.set(x, jungleFloorY + h * 0.5 - 1, z);
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    group.add(trunk);
  };

  const buildBranchSegment = (cfg: {
    id: string;
    kind: JungleBranch['kind'];
    zStart: number;
    zEnd: number;
    yStart: number;
    yEnd: number;
    xStart: number;
    xEnd: number;
    curveMidOffset: number;
    curveWobble: number;
    halfWidth: number;
    isWet?: boolean;
    checkpoint?: boolean;
  }) => {
    const segLen = Math.max(1, cfg.zEnd - cfg.zStart);
    const sagAmount = cfg.kind === 'rope-bridge' ? 0.95 : 0;
    const evalCenterX = (u: number) =>
      THREE.MathUtils.lerp(cfg.xStart, cfg.xEnd, u) +
      cfg.curveMidOffset * Math.sin(u * Math.PI) +
      cfg.curveWobble * Math.sin(u * Math.PI * 2);

    const evalBaseY = (u: number) =>
      THREE.MathUtils.lerp(cfg.yStart, cfg.yEnd, u) - sagAmount * Math.sin(u * Math.PI);

    let surfaceType: SurfaceMaterialType = 'bark';
    let mesh: THREE.Object3D | undefined;
    const isRound = cfg.kind === 'thin-stick' || cfg.kind === 'moss-branch' || cfg.kind === 'bamboo-pole';
    const maxFlex = cfg.kind === 'thin-stick' || cfg.kind === 'bamboo-pole' ? 0.14 : cfg.kind === 'moss-branch' ? 0.11 : 0;

    if (cfg.kind === 'tree-platform') {
      surfaceType = 'wood';
      const cx = (cfg.xStart + cfg.xEnd) * 0.5;
      const midZ = (cfg.zStart + cfg.zEnd) * 0.5;
      const midY = (cfg.yStart + cfg.yEnd) * 0.5;

      // Colossal tree trunk base supporting the checkpoint deck
      addTreeAnchorTrunk(cx, midY - 0.3, midZ, 2.25);

      const deckGeo = trackGeo(new THREE.BoxGeometry(cfg.halfWidth * 2, 0.42, segLen));
      const deck = new THREE.Mesh(deckGeo, platformMat);
      deck.position.set(cx, midY - 0.21, midZ);
      deck.castShadow = true;
      deck.receiveShadow = true;
      group.add(deck);

      // Rope side posts
      const postGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 1.3, 6));
      for (const side of [-1, 1]) {
        for (const zOff of [-segLen * 0.4, 0, segLen * 0.4]) {
          const p = new THREE.Mesh(postGeo, barkMat);
          p.position.set(cx + side * (cfg.halfWidth - 0.08), midY + 0.62, midZ + zOff);
          group.add(p);
        }
        const railGeo = trackGeo(new THREE.CylinderGeometry(0.035, 0.035, segLen * 0.82, 6));
        railGeo.rotateX(Math.PI / 2);
        const rail = new THREE.Mesh(railGeo, ropeMat);
        rail.position.set(cx + side * (cfg.halfWidth - 0.08), midY + 1.15, midZ);
        group.add(rail);
      }

      if (cfg.checkpoint) {
        checkpoints.push(midZ);
        const lanternMat = trackMat(
          new THREE.MeshStandardMaterial({
            color: spec.accentColor,
            emissive: spec.accentColor,
            emissiveIntensity: 0.75,
            roughness: 0.25,
          })
        );
        const archPostGeo = trackGeo(new THREE.CylinderGeometry(0.09, 0.12, 4.2, 7));
        for (const side of [-1, 1]) {
          const ap = new THREE.Mesh(archPostGeo, barkMat);
          ap.position.set(cx + side * (cfg.halfWidth - 0.1), midY + 2.1, midZ);
          group.add(ap);
          const lantern = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.24, 10, 8)), lanternMat);
          lantern.position.set(cx + side * (cfg.halfWidth - 0.1), midY + 4.15, midZ);
          group.add(lantern);
        }
      }
    } else if (cfg.kind === 'rope-bridge') {
      surfaceType = 'bamboo';
      const slatCount = Math.floor(segLen / 0.85);
      const slatGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.11, cfg.halfWidth * 2, 8));
      slatGeo.rotateZ(Math.PI / 2);
      const bridgeGrp = new THREE.Group();
      for (let s = 0; s < slatCount; s++) {
        const u = (s + 0.5) / slatCount;
        const sz = THREE.MathUtils.lerp(cfg.zStart, cfg.zEnd, u);
        const sx = evalCenterX(u);
        const sy = evalBaseY(u);
        const slat = new THREE.Mesh(slatGeo, bambooMat);
        slat.position.set(sx, sy - 0.11, sz);
        slat.castShadow = true;
        slat.receiveShadow = true;
        bridgeGrp.add(slat);
      }
      // Side hemp ropes
      for (const side of [-1, 1]) {
        const rPts: THREE.Vector3[] = [];
        const lPts: THREE.Vector3[] = [];
        for (let k = 0; k <= 14; k++) {
          const u = k / 14;
          const rx = evalCenterX(u) + side * (cfg.halfWidth + 0.06);
          const ry = evalBaseY(u);
          const rz = THREE.MathUtils.lerp(cfg.zStart, cfg.zEnd, u);
          rPts.push(new THREE.Vector3(rx, ry + 0.95, rz));
          lPts.push(new THREE.Vector3(rx, ry - 0.06, rz));
        }
        const topRope = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rPts), 22, 0.032, 6, false)), ropeMat);
        const botRope = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lPts), 22, 0.04, 6, false)), ropeMat);
        bridgeGrp.add(topRope, botRope);
      }
      group.add(bridgeGrp);
      mesh = bridgeGrp;
    } else {
      // Curved organic stick / mossy wet branch / single narrow bamboo pole / broken ramp
      surfaceType = cfg.isWet ? 'wet-wood' : cfg.kind === 'bamboo-pole' ? 'bamboo' : 'bark';
      const pts: THREE.Vector3[] = [];
      const steps = 18;
      for (let s = 0; s <= steps; s++) {
        const u = s / steps;
        pts.push(
          new THREE.Vector3(
            evalCenterX(u),
            evalBaseY(u) - cfg.halfWidth * 0.92,
            THREE.MathUtils.lerp(cfg.zStart, cfg.zEnd, u)
          )
        );
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const radialSegs = cfg.kind === 'bamboo-pole' ? 14 : 11;
      const tubeGeo = trackGeo(new THREE.TubeGeometry(curve, 32, cfg.halfWidth, radialSegs, false));
      const mat =
        cfg.isWet
          ? wetMossMat
          : cfg.kind === 'moss-branch'
            ? mossBarkMat
            : cfg.kind === 'bamboo-pole'
              ? bambooMat
              : dryStickMat;

      const stickGrp = new THREE.Group();
      const stickMesh = new THREE.Mesh(tubeGeo, mat);
      stickMesh.castShadow = true;
      stickMesh.receiveShadow = true;
      stickGrp.add(stickMesh);

      // Organic peeling bark knots, small side twigs, or rope lashings along stick
      const knotCount = Math.max(2, Math.floor(segLen / 11));
      const twigGeo = trackGeo(new THREE.ConeGeometry(cfg.halfWidth * 0.42, 0.85, 6));
      for (let k = 1; k <= knotCount; k++) {
        const u = k / (knotCount + 1);
        const p = curve.getPointAt(u);
        if (cfg.kind === 'bamboo-pole') {
          const collar = new THREE.Mesh(
            trackGeo(new THREE.TorusGeometry(cfg.halfWidth * 1.08, 0.032, 6, 12)),
            ropeMat
          );
          collar.position.copy(p);
          stickGrp.add(collar);
        } else {
          const twig = new THREE.Mesh(twigGeo, barkMat);
          const side = k % 2 === 0 ? 1 : -1;
          twig.position.set(p.x + side * cfg.halfWidth * 0.9, p.y - 0.04, p.z);
          twig.rotation.set(0.3, 0, -side * 1.05);
          stickGrp.add(twig);
        }
      }

      // Jagged broken-branch splinter shards at tip of broken ramps!
      if (cfg.kind === 'broken-ramp') {
        const tip = curve.getPointAt(1);
        const shardGeo = trackGeo(new THREE.ConeGeometry(cfg.halfWidth * 0.45, 0.95, 5));
        for (let s = 0; s < 3; s++) {
          const shard = new THREE.Mesh(shardGeo, dryStickMat);
          shard.position.set(tip.x + (s - 1) * cfg.halfWidth * 0.45, tip.y + 0.04, tip.z + 0.35);
          shard.rotation.x = Math.PI * 0.48;
          stickGrp.add(shard);
        }
      }

      group.add(stickGrp);
      mesh = stickGrp;
    }

    // Centerline coins following exact curved path!
    if (cfg.kind !== 'tree-platform' && cfg.kind !== 'broken-ramp') {
      const coinCount = segLen > 34 ? 3 : 2;
      for (let c = 0; c < coinCount; c++) {
        const u = (c + 1) / (coinCount + 1);
        coins.push({
          id: `${cfg.id}-c-${c}`,
          x: evalCenterX(u),
          y: evalBaseY(u) + 0.78,
          z: THREE.MathUtils.lerp(cfg.zStart, cfg.zEnd, u),
          collected: false,
          meshIndex: coins.length,
        });
      }
    }

    branches.push({
      id: cfg.id,
      kind: cfg.kind,
      zStart: cfg.zStart,
      zEnd: cfg.zEnd,
      yStart: cfg.yStart,
      yEnd: cfg.yEnd,
      xStart: cfg.xStart,
      xEnd: cfg.xEnd,
      curveMidOffset: cfg.curveMidOffset,
      curveWobble: cfg.curveWobble,
      halfWidth: cfg.halfWidth,
      surfaceType,
      isWet: !!cfg.isWet,
      isRound,
      maxFlex,
      flexOffset: 0,
      flexVel: 0,
      sagAmount,
      mesh,
      isCheckpoint: cfg.checkpoint,
      evalCenterX,
      evalBaseY,
    });
  };

  // --- STAGE COURSE BLUEPRINT: CURVED STICKS, Y-SPLITS, BAMBOO POLES & WET WATERFALL BRANCHES ---
  type StageItem =
    | {
        type: 'single';
        kind: JungleBranch['kind'];
        len: number;
        halfW: number;
        dx: number;
        dy: number;
        curveMid?: number;
        wobble?: number;
        isWet?: boolean;
        gapBefore?: number;
        checkpoint?: boolean;
      }
    | {
        type: 'y-split';
        len: number;
        halfW: number;
        dy: number;
        spread: number;
        isWet?: boolean;
      };

  const course: StageItem[] = isWaterfallTrack
    ? [
        { type: 'single', kind: 'tree-platform', len: 24, halfW: 1.8, dx: 0, dy: 0 },
        { type: 'single', kind: 'thin-stick', len: 42, halfW: 0.25, dx: 0.8, dy: 0.6, curveMid: 1.4, wobble: 0.45 },
        { type: 'single', kind: 'moss-branch', len: 46, halfW: 0.24, dx: -0.8, dy: 0.8, curveMid: -1.6, isWet: true },
        { type: 'single', kind: 'bamboo-pole', len: 44, halfW: 0.21, dx: 0.4, dy: 0.5, curveMid: 0.9 },
        { type: 'single', kind: 'broken-ramp', len: 14, halfW: 0.34, dx: 0, dy: 2.0 },
        { type: 'single', kind: 'tree-platform', len: 22, halfW: 1.75, dx: 0, dy: -1.0, gapBefore: 5.2, checkpoint: true },
        { type: 'y-split', len: 48, halfW: 0.23, dy: 0.9, spread: 2.6, isWet: true },
        { type: 'single', kind: 'tree-platform', len: 20, halfW: 1.85, dx: 0, dy: 0 },
        { type: 'single', kind: 'rope-bridge', len: 52, halfW: 0.56, dx: 0, dy: -0.4 },
        { type: 'single', kind: 'thin-stick', len: 48, halfW: 0.20, dx: 1.2, dy: 1.1, curveMid: -1.5, wobble: 0.5 },
        { type: 'single', kind: 'moss-branch', len: 50, halfW: 0.22, dx: -1.2, dy: 0.6, curveMid: 1.8, isWet: true },
        { type: 'single', kind: 'tree-platform', len: 22, halfW: 1.75, dx: 0, dy: 0, checkpoint: true },
        { type: 'single', kind: 'bamboo-pole', len: 52, halfW: 0.19, dx: 0.6, dy: 1.0, curveMid: 1.4 },
        { type: 'single', kind: 'broken-ramp', len: 15, halfW: 0.32, dx: 0, dy: 2.2 },
        { type: 'single', kind: 'moss-branch', len: 46, halfW: 0.23, dx: 0, dy: -0.8, curveMid: -1.2, isWet: true, gapBefore: 5.8 },
        { type: 'y-split', len: 52, halfW: 0.21, dy: 1.0, spread: 2.8, isWet: false },
        { type: 'single', kind: 'tree-platform', len: 24, halfW: 1.85, dx: 0, dy: 0, checkpoint: true },
        { type: 'single', kind: 'thin-stick', len: 58, halfW: 0.18, dx: 0, dy: 1.2, curveMid: 1.6, wobble: 0.55 },
        { type: 'single', kind: 'bamboo-pole', len: 50, halfW: 0.20, dx: 0, dy: 0.5, curveMid: -1.2 },
        { type: 'single', kind: 'rope-bridge', len: 54, halfW: 0.58, dx: 0, dy: -0.4 },
        { type: 'single', kind: 'tree-platform', len: 160, halfW: 2.2, dx: 0, dy: 0 },
      ]
    : [
        { type: 'single', kind: 'tree-platform', len: 24, halfW: 1.85, dx: 0, dy: 0 },
        { type: 'single', kind: 'thin-stick', len: 44, halfW: 0.26, dx: 0.6, dy: 0.8, curveMid: 1.2, wobble: 0.35 },
        { type: 'single', kind: 'bamboo-pole', len: 44, halfW: 0.22, dx: -0.6, dy: 0.6, curveMid: -1.1 },
        { type: 'single', kind: 'moss-branch', len: 46, halfW: 0.24, dx: 0.8, dy: 0.8, curveMid: 1.5, isWet: true },
        { type: 'single', kind: 'broken-ramp', len: 14, halfW: 0.36, dx: 0, dy: 1.9 },
        { type: 'single', kind: 'tree-platform', len: 22, halfW: 1.8, dx: 0, dy: -0.9, gapBefore: 4.8, checkpoint: true },
        { type: 'y-split', len: 46, halfW: 0.23, dy: 0.8, spread: 2.5 },
        { type: 'single', kind: 'tree-platform', len: 20, halfW: 1.85, dx: 0, dy: 0 },
        { type: 'single', kind: 'rope-bridge', len: 54, halfW: 0.60, dx: 0, dy: -0.4 },
        { type: 'single', kind: 'thin-stick', len: 48, halfW: 0.21, dx: 0.9, dy: 1.0, curveMid: -1.5, wobble: 0.45 },
        { type: 'single', kind: 'bamboo-pole', len: 48, halfW: 0.20, dx: -0.9, dy: 0.6, curveMid: 1.2 },
        { type: 'single', kind: 'tree-platform', len: 22, halfW: 1.8, dx: 0, dy: 0, checkpoint: true },
        { type: 'single', kind: 'moss-branch', len: 50, halfW: 0.22, dx: 0.5, dy: 0.9, curveMid: 1.6, isWet: true },
        { type: 'single', kind: 'broken-ramp', len: 15, halfW: 0.34, dx: 0, dy: 2.1 },
        { type: 'single', kind: 'thin-stick', len: 46, halfW: 0.21, dx: -0.5, dy: -0.8, curveMid: -1.3, gapBefore: 5.4 },
        { type: 'single', kind: 'bamboo-pole', len: 50, halfW: 0.19, dx: 0, dy: 0.6, curveMid: 1.1 },
        { type: 'single', kind: 'tree-platform', len: 22, halfW: 1.8, dx: 0, dy: 0, checkpoint: true },
        { type: 'single', kind: 'rope-bridge', len: 56, halfW: 0.58, dx: 0, dy: -0.3 },
        { type: 'single', kind: 'thin-stick', len: 52, halfW: 0.19, dx: 0, dy: 1.0, curveMid: -1.4, wobble: 0.45 },
        { type: 'single', kind: 'tree-platform', len: 180, halfW: 2.2, dx: 0, dy: 0 },
      ];

  let curZ = -10;
  let curY = 0;
  let curX = 0;

  course.forEach((item, idx) => {
    if (item.type === 'single') {
      if (item.gapBefore) {
        for (let k = 0; k < 3; k++) {
          coins.push({
            id: `j-gap-coin-${idx}-${k}`,
            x: curX,
            y: curY + 0.9 + Math.sin(((k + 1) / 4) * Math.PI) * 1.9,
            z: curZ + (k + 1) * (item.gapBefore / 4),
            collected: false,
            meshIndex: coins.length,
          });
        }
        curZ += item.gapBefore;
      }

      const zStart = curZ;
      const zEnd = curZ + item.len;
      const yStart = curY;
      const yEnd = curY + item.dy;
      const xStart = curX;
      const xEnd = item.kind === 'tree-platform' ? curX : curX + item.dx;

      if (item.isWet) {
        addWaterfallCascade((zStart + zEnd) * 0.5, (yStart + yEnd) * 0.5, idx % 2 === 0 ? -1 : 1);
      }

      buildBranchSegment({
        id: `j-seg-${idx}`,
        kind: item.kind,
        zStart,
        zEnd,
        yStart,
        yEnd,
        xStart,
        xEnd,
        curveMidOffset: item.curveMid ?? 0,
        curveWobble: item.wobble ?? 0,
        halfWidth: item.halfW,
        isWet: item.isWet,
        checkpoint: item.checkpoint,
      });

      curZ = zEnd;
      curY = yEnd;
      curX = xEnd;
    } else {
      // Y-Shaped Tree Branch Split!
      const zStart = curZ;
      const zEnd = curZ + item.len;
      const yStart = curY;
      const yEnd = curY + item.dy;

      // Left fork curves out left then reconverges onto next platform
      buildBranchSegment({
        id: `j-split-L-${idx}`,
        kind: item.isWet ? 'moss-branch' : 'thin-stick',
        zStart,
        zEnd,
        yStart,
        yEnd,
        xStart: curX,
        xEnd: curX,
        curveMidOffset: -item.spread,
        curveWobble: 0,
        halfWidth: item.halfW,
        isWet: item.isWet,
      });

      // Right fork curves out right then reconverges
      buildBranchSegment({
        id: `j-split-R-${idx}`,
        kind: item.isWet ? 'moss-branch' : 'thin-stick',
        zStart,
        zEnd,
        yStart,
        yEnd,
        xStart: curX,
        xEnd: curX,
        curveMidOffset: item.spread,
        curveWobble: 0,
        halfWidth: item.halfW,
        isWet: item.isWet,
      });

      curZ = zEnd;
      curY = yEnd;
    }
  });

  // Checkered Finish Arch at spec.lengthMeters
  const finBranch =
    branches.find((b) => spec.lengthMeters >= b.zStart && spec.lengthMeters <= b.zEnd) ??
    branches[branches.length - 1];
  const finY = finBranch ? finBranch.yEnd : 0;
  const finX = finBranch ? finBranch.xEnd : 0;
  const finPostGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.22, 5.2, 8));
  for (const side of [-1, 1]) {
    const p = new THREE.Mesh(finPostGeo, barkMat);
    p.position.set(finX + side * 2.4, finY + 2.6, spec.lengthMeters);
    group.add(p);
  }
  const finishBannerGeo = trackGeo(new THREE.BoxGeometry(5.2, 1.1, 0.35));
  const finishBannerMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.checkeredMap, roughness: 0.4 }));
  const finishBanner = new THREE.Mesh(finishBannerGeo, finishBannerMat);
  finishBanner.position.set(finX, finY + 5.1, spec.lengthMeters);
  group.add(finishBanner);

  // Instanced Collectible Coins
  const coinGeo = trackGeo(new THREE.CylinderGeometry(0.46, 0.46, 0.14, 18));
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
    for (const b of branches) {
      if (z >= b.zStart && z <= b.zEnd) {
        const u = (z - b.zStart) / Math.max(0.01, b.zEnd - b.zStart);
        return b.evalBaseY(u);
      }
    }
    return 0;
  };

  const sampleSurface = (x: number, z: number): SurfaceSample => {
    // Support Y-splits cleanly by evaluating all matching branches at z & picking closest X!
    let best: JungleBranch | null = null;
    let bestDist = Infinity;
    let bestU = 0;
    let bestCx = 0;

    for (const b of branches) {
      if (z >= b.zStart - 0.12 && z <= b.zEnd + 0.12) {
        const segLen = Math.max(0.01, b.zEnd - b.zStart);
        const u = THREE.MathUtils.clamp((z - b.zStart) / segLen, 0, 1);
        const cx = b.evalCenterX(u);
        const dist = Math.abs(x - cx);
        if (dist < bestDist) {
          bestDist = dist;
          best = b;
          bestU = u;
          bestCx = cx;
        }
      }
    }

    if (best) {
      const segLen = Math.max(0.01, best.zEnd - best.zStart);
      const dx = x - bestCx;
      // Tire contact width tolerance on ultra-thin rounded stick
      const onDeck = Math.abs(dx) <= best.halfWidth + 0.095;
      const du = 0.02;
      const u0 = Math.max(0, bestU - du);
      const u1 = Math.min(1, bestU + du);
      const y0 = best.evalBaseY(u0) - best.flexOffset * Math.sin(u0 * Math.PI);
      const y1 = best.evalBaseY(u1) - best.flexOffset * Math.sin(u1 * Math.PI);
      const dz = (u1 - u0) * segLen;
      let y = best.evalBaseY(bestU) - best.flexOffset * Math.sin(bestU * Math.PI);
      const slopeAngle = dz > 0.001 ? -Math.atan2(y1 - y0, dz) : 0;

      let lateralSlope = 0;
      if (best.isRound && onDeck) {
        const r = best.halfWidth;
        const clampedDx = THREE.MathUtils.clamp(dx, -r * 0.96, r * 0.96);
        const drop = r - Math.sqrt(Math.max(0.0005, r * r - clampedDx * clampedDx));
        y -= drop * 0.45;
        lateralSlope = (clampedDx / r) * (best.isWet ? 0.56 : 0.34);
      }

      return {
        y,
        slopeAngle,
        onRoad: onDeck,
        onRamp: best.kind === 'broken-ramp',
        supported: onDeck,
        centerX: bestCx,
        halfWidth: best.halfWidth,
        surfaceType: best.surfaceType,
        lateralSlope,
        isWet: best.isWet,
        canyonFloorY: jungleFloorY,
      };
    }

    return {
      y: jungleFloorY,
      slopeAngle: 0,
      onRoad: false,
      onRamp: false,
      supported: false,
      centerX: 0,
      halfWidth: 0,
      surfaceType: 'bark',
      lateralSlope: 0,
      isWet: false,
      canyonFloorY: jungleFloorY,
    };
  };

  const updateDynamicObstacles = (elapsed: number, dt: number, bikeZ: number, bikeOnGround: boolean) => {
    textures.waterNormal.offset.y = elapsed * 0.045;
    textures.waterNormal.offset.x = Math.sin(elapsed * 0.5) * 0.02;

    for (const b of branches) {
      if (b.maxFlex > 0 && b.mesh) {
        const onBranch = bikeOnGround && bikeZ >= b.zStart && bikeZ <= b.zEnd;
        let targetFlex = 0;
        if (onBranch) {
          const u = THREE.MathUtils.clamp((bikeZ - b.zStart) / Math.max(0.01, b.zEnd - b.zStart), 0, 1);
          targetFlex = b.maxFlex * Math.sin(u * Math.PI);
        }
        const springF = (targetFlex - b.flexOffset) * 24 - b.flexVel * 6.5;
        b.flexVel += springF * dt;
        b.flexOffset = THREE.MathUtils.clamp(b.flexOffset + b.flexVel * dt, -0.04, b.maxFlex * 1.4);
        b.mesh.position.y = -b.flexOffset * 0.65;
      }
    }
  };

  const coinDummy = new THREE.Object3D();
  const update = (elapsed: number) => {
    // Gently sway hanging jungle vines
    for (let i = 0; i < vineMeshes.length; i++) {
      const v = vineMeshes[i];
      v.mesh.rotation.z = Math.sin(elapsed * 1.15 + v.phase) * 0.08;
      v.mesh.rotation.x = Math.cos(elapsed * 0.9 + v.phase) * 0.04;
    }

    // Floating coins
    for (let i = 0; i < coins.length; i++) {
      const c = coins[i];
      if (c.collected) {
        coinDummy.position.set(0, -500, 0);
        coinDummy.scale.setScalar(0.001);
      } else {
        coinDummy.position.set(c.x, c.y + Math.sin(elapsed * 3.5 + i) * 0.14, c.z);
        coinDummy.rotation.set(0, elapsed * 2.8 + i * 0.4, 0);
        coinDummy.scale.setScalar(1);
      }
      coinDummy.updateMatrix();
      coinInstancedMesh.setMatrixAt(i, coinDummy.matrix);
    }
    coinInstancedMesh.instanceMatrix.needsUpdate = true;
  };

  update(0);

  // Build empty placeholder PlankSegment array satisfying BuiltTrack contract
  const planks: PlankSegment[] = [];

  return {
    group,
    isPlankChallenge: true,
    isJungleStick: true,
    canyonFloorY: jungleFloorY,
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
