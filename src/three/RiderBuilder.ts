import * as THREE from 'three';
import { HELMETS, JACKETS, PANTS, SHOES } from '../data/customization';
import { RiderOutfit } from '../types/game';
import { BuiltBike } from './BikeBuilder';
import { disposeCustomRiderObject } from './CustomRiderLoader';

export interface BuiltRider {
  root: THREE.Group;
  pelvis: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  mxPeak: THREE.Mesh;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  applyOutfit: (outfit: RiderOutfit) => void;
  setCustomModel: (model: THREE.Group | null) => void;
  hasCustomModel: () => boolean;
  setPoseStanding: (elapsed: number) => void;
  setPoseRiding: (
    bike: BuiltBike,
    speedRatio: number,
    steer: number,
    pitchVel: number,
    wheelie: boolean,
    accelBias?: number,
    elapsed?: number
  ) => void;
  dispose: () => void;
}

export function buildRider(initialOutfit: RiderOutfit): BuiltRider {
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

  // Stylized Girl Toon & Dynamic Gear Materials
  const skinMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf4ccb4, roughness: 0.62, metalness: 0.02 })
  );
  const hairMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x17141c, roughness: 0.52, metalness: 0.14 })
  );
  const scarfMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd92630, roughness: 0.84, metalness: 0.02 })
  );
  const eyeWhiteMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xf8fafc })
  );
  const eyeIrisMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1f1924, roughness: 0.15, metalness: 0.1 })
  );
  const lipMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xc97b74, roughness: 0.48 })
  );

  const helmetMat = trackMat(
    new THREE.MeshPhysicalMaterial({ color: 0x1e293b, roughness: 0.2, metalness: 0.35, clearcoat: 1.0 })
  );
  const helmetAccentMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x39b54a, roughness: 0.3, metalness: 0.2 })
  );
  const visorMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0f172a,
      roughness: 0.08,
      metalness: 0.65,
      clearcoat: 1.0,
    })
  );
  const jacketMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x181b22, roughness: 0.66, metalness: 0.06 })
  );
  const jacketAccentMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd92630, roughness: 0.55, metalness: 0.08 })
  );
  const pantsMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x14171f, roughness: 0.74, metalness: 0.04 })
  );
  const pantsAccentMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x333945, roughness: 0.6, metalness: 0.08 })
  );
  const bootMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x17171c, roughness: 0.44, metalness: 0.14 })
  );
  const bootAccentMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd92630, roughness: 0.38, metalness: 0.2 })
  );
  const gloveMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x121318, roughness: 0.78, metalness: 0.05 })
  );

  const root = new THREE.Group();

  // Procedural Girl Toon Group
  const proceduralGroup = new THREE.Group();
  root.add(proceduralGroup);

  // External Custom Model Mount Group (.OBJ / .GLB / .GLTF)
  const customMountGroup = new THREE.Group();
  customMountGroup.visible = false;
  root.add(customMountGroup);
  let activeCustomModel: THREE.Group | null = null;

  // Pelvis (stylized slender hip pivot)
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.88, 0);
  proceduralGroup.add(pelvis);

  const pelvisMesh = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.115, 0.065, 6, 12)), pantsMat);
  pelvisMesh.rotation.z = Math.PI / 2;
  pelvisMesh.scale.set(0.95, 1.0, 0.85);
  pelvisMesh.castShadow = true;
  pelvis.add(pelvisMesh);

  // Tapered Girl Torso / Dark Fitted Top
  const torso = new THREE.Group();
  torso.position.set(0, 0.07, 0);
  pelvis.add(torso);

  const waistMesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.115, 0.105, 0.14, 12)), jacketMat);
  waistMesh.position.set(0, 0.09, 0);
  waistMesh.scale.set(1.02, 1, 0.78);
  waistMesh.castShadow = true;
  torso.add(waistMesh);

  const chestMesh = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.125, 0.18, 8, 14)), jacketMat);
  chestMesh.position.set(0, 0.27, 0.01);
  chestMesh.scale.set(1.04, 1.0, 0.78);
  chestMesh.castShadow = true;
  torso.add(chestMesh);

  // Subtle dark collar trim & belt accent
  const beltTrim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.112, 0.116, 0.04, 12)), jacketAccentMat);
  beltTrim.position.set(0, 0.025, 0);
  beltTrim.scale.set(1.04, 1, 0.84);
  torso.add(beltTrim);

  // --- WRAPPED & FLOWING RED SCARF AROUND NECK ---
  const scarfCollarGroup = new THREE.Group();
  scarfCollarGroup.position.set(0, 0.43, 0.01);
  torso.add(scarfCollarGroup);

  const scarfWrap1 = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.105, 0.046, 10, 20)), scarfMat);
  scarfWrap1.rotation.x = Math.PI / 2 + 0.12;
  scarfWrap1.scale.set(1.05, 0.96, 1.08);
  scarfWrap1.castShadow = true;
  scarfCollarGroup.add(scarfWrap1);

  const scarfWrap2 = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.095, 0.038, 10, 18)), scarfMat);
  scarfWrap2.position.set(0, 0.035, -0.005);
  scarfWrap2.rotation.x = Math.PI / 2 - 0.08;
  scarfWrap2.castShadow = true;
  scarfCollarGroup.add(scarfWrap2);

  // Flowing Red Scarf Tails trailing behind neck/shoulder
  const scarfTail1 = new THREE.Group();
  scarfTail1.position.set(-0.045, 0.0, -0.09);
  scarfCollarGroup.add(scarfTail1);

  const tailSeg1Mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.085, 0.24, 0.024)), scarfMat);
  tailSeg1Mesh.position.set(0, -0.11, -0.02);
  tailSeg1Mesh.castShadow = true;
  scarfTail1.add(tailSeg1Mesh);

  const scarfTail2 = new THREE.Group();
  scarfTail2.position.set(0, -0.22, -0.02);
  scarfTail1.add(scarfTail2);

  const tailSeg2Mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.072, 0.22, 0.018)), scarfMat);
  tailSeg2Mesh.position.set(0, -0.1, 0);
  tailSeg2Mesh.castShadow = true;
  scarfTail2.add(tailSeg2Mesh);

  // Secondary short inner tail for layered drape
  const scarfSideTail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.065, 0.17, 0.02)), scarfMat);
  scarfSideTail.position.set(0.06, -0.08, -0.085);
  scarfSideTail.rotation.set(0.16, 0, 0.14);
  scarfCollarGroup.add(scarfSideTail);

  // --- GIRL TOON HEAD, SHORT LAYERED DARK HAIR & OPTIONAL HELMET ---
  const head = new THREE.Group();
  head.position.set(0, 0.46, 0.015);
  torso.add(head);

  const neck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.042, 0.05, 0.09, 10)), skinMat);
  neck.position.y = 0.02;
  head.add(neck);

  // Stylized Girl Head Group (always visible unless helmet covers it)
  const faceAndHairGroup = new THREE.Group();
  faceAndHairGroup.position.set(0, 0.145, 0);
  head.add(faceAndHairGroup);

  const headMesh = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.112, 20, 16)), skinMat);
  headMesh.scale.set(0.92, 1.04, 0.96);
  headMesh.castShadow = true;
  faceAndHairGroup.add(headMesh);

  // Expressive Girl Toon Eyes, Eyebrows & Mouth
  for (const side of [-1, 1]) {
    const eyeBg = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.022, 10, 8)), eyeWhiteMat);
    eyeBg.position.set(side * 0.04, 0.005, 0.095);
    eyeBg.scale.set(1.1, 0.9, 0.45);
    faceAndHairGroup.add(eyeBg);

    const iris = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.014, 10, 8)), eyeIrisMat);
    iris.position.set(side * 0.04, 0.005, 0.103);
    iris.scale.set(0.9, 1.0, 0.4);
    faceAndHairGroup.add(iris);

    const highlight = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.004, 6, 6)), eyeWhiteMat);
    highlight.position.set(side * 0.04 + 0.004, 0.011, 0.108);
    faceAndHairGroup.add(highlight);

    const brow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.032, 0.006, 0.01)), hairMat);
    brow.position.set(side * 0.04, 0.034, 0.102);
    brow.rotation.z = side * -0.1;
    faceAndHairGroup.add(brow);
  }

  const lips = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.028, 0.008, 0.012)), lipMat);
  lips.position.set(0, -0.054, 0.101);
  faceAndHairGroup.add(lips);

  // Short Layered Dark Hair (Crown + Bangs + Side Cheek Locks + Nape Layers)
  const hairCrown = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.122, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.68)),
    hairMat
  );
  hairCrown.position.set(0, 0.014, -0.012);
  hairCrown.rotation.x = -0.22;
  hairCrown.castShadow = true;
  faceAndHairGroup.add(hairCrown);

  // Back layered hair bob / nape spikes (clearly visible from chase camera!)
  const backHairLayer = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.118, 0.095, 0.15, 12)), hairMat);
  backHairLayer.position.set(0, -0.04, -0.035);
  backHairLayer.scale.set(0.95, 1.0, 0.78);
  backHairLayer.castShadow = true;
  faceAndHairGroup.add(backHairLayer);

  const strandGeo = trackGeo(new THREE.ConeGeometry(0.038, 0.145, 7));
  for (let s = -2; s <= 2; s++) {
    const spike = new THREE.Mesh(strandGeo, hairMat);
    spike.position.set(s * 0.038, -0.085, -0.075 + Math.abs(s) * 0.012);
    spike.rotation.set(Math.PI + 0.22, 0, s * 0.12);
    faceAndHairGroup.add(spike);
  }

  // Side-swept front bangs & cheek-framing locks
  const bangGeo = trackGeo(new THREE.ConeGeometry(0.034, 0.115, 7));
  for (let b = -1; b <= 2; b++) {
    const bang = new THREE.Mesh(bangGeo, hairMat);
    bang.position.set(b * 0.032 - 0.012, 0.056, 0.088);
    bang.rotation.set(Math.PI - 0.42, 0, 0.25 + b * 0.08);
    faceAndHairGroup.add(bang);
  }
  for (const side of [-1, 1]) {
    const sideLock = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.034, 0.16, 7)), hairMat);
    sideLock.position.set(side * 0.096, -0.02, 0.048);
    sideLock.rotation.set(Math.PI - 0.15, 0, side * -0.14);
    faceAndHairGroup.add(sideLock);
  }

  // Optional Racing Helmet Shell (hidden when helmet-none is active!)
  const helmetGroup = new THREE.Group();
  helmetGroup.visible = false;
  head.add(helmetGroup);

  const helmetShell = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.14, 20, 16)), helmetMat);
  helmetShell.position.set(0, 0.145, 0);
  helmetShell.scale.set(0.92, 1.0, 1.12);
  helmetShell.castShadow = true;
  helmetGroup.add(helmetShell);

  const chinGuard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.17, 0.08, 0.115)), helmetAccentMat);
  chinGuard.position.set(0, 0.085, 0.11);
  helmetGroup.add(chinGuard);

  const visor = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.13, 0.133, 0.08, 16, 1, true, -0.95, 1.9)), visorMat);
  visor.position.set(0, 0.155, 0.03);
  helmetGroup.add(visor);

  const mxPeak = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.155, 0.015, 0.135)), helmetAccentMat);
  mxPeak.position.set(0, 0.23, 0.115);
  mxPeak.rotation.x = 0.22;
  helmetGroup.add(mxPeak);

  // Slender Articulated Arms Builder
  const makeArm = (side: number) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.165, 0.37, 0);
    torso.add(shoulder);

    const shoulderJoint = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.048, 10, 8)), jacketMat);
    shoulder.add(shoulderJoint);

    const upperArm = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.036, 0.2, 6, 10)), jacketMat);
    upperArm.position.set(0, -0.125, 0);
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.255, 0);
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.031, 0.185, 6, 10)), skinMat);
    forearm.position.set(0, -0.115, 0);
    forearm.castShadow = true;
    elbow.add(forearm);

    const glove = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.052, 0.072, 0.06)), gloveMat);
    glove.position.set(0, -0.235, 0.012);
    elbow.add(glove);

    return { shoulder, elbow };
  };

  const leftArm = makeArm(1);
  const rightArm = makeArm(-1);

  // Slender Articulated Legs Builder
  const makeLeg = (side: number) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.088, -0.02, 0);
    pelvis.add(hip);

    const thigh = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.056, 0.29, 6, 10)), pantsMat);
    thigh.position.set(0, -0.19, 0);
    thigh.castShadow = true;
    hip.add(thigh);

    const kneePad = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.046, 10, 8)), pantsAccentMat);
    kneePad.position.set(0, -0.38, 0.016);
    hip.add(kneePad);

    const knee = new THREE.Group();
    knee.position.set(0, -0.38, 0);
    hip.add(knee);

    const shin = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.044, 0.27, 6, 10)), bootMat);
    shin.position.set(0, -0.19, 0);
    shin.castShadow = true;
    knee.add(shin);

    const bootTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.075, 0.08, 0.08)), bootAccentMat);
    bootTrim.position.set(0, -0.22, 0.008);
    knee.add(bootTrim);

    const foot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.064, 0.19)), bootMat);
    foot.position.set(0, -0.4, 0.048);
    foot.castShadow = true;
    knee.add(foot);

    return { hip, knee };
  };

  const leftLeg = makeLeg(1);
  const rightLeg = makeLeg(-1);

  const applyOutfit = (outfit: RiderOutfit) => {
    const helmet = HELMETS.find((h) => h.id === outfit.helmetId) ?? HELMETS[0];
    const jacket = JACKETS.find((j) => j.id === outfit.jacketId) ?? JACKETS[0];
    const pants = PANTS.find((p) => p.id === outfit.pantsId) ?? PANTS[0];
    const shoes = SHOES.find((s) => s.id === outfit.shoesId) ?? SHOES[0];

    const showHair = helmet.id === 'helmet-none';
    helmetGroup.visible = !showHair;
    faceAndHairGroup.visible = showHair;

    helmetMat.color.set(helmet.primaryColor);
    helmetMat.roughness = helmet.roughness ?? 0.2;
    helmetMat.metalness = helmet.metalness ?? 0.35;
    helmetAccentMat.color.set(helmet.secondaryColor);
    visorMat.color.set(helmet.visorColor ?? '#0f172a');
    mxPeak.visible = !!helmet.hasMxPeak;

    jacketMat.color.set(jacket.primaryColor);
    jacketMat.roughness = jacket.roughness ?? 0.65;
    jacketMat.metalness = jacket.metalness ?? 0.08;
    jacketAccentMat.color.set(jacket.secondaryColor);

    pantsMat.color.set(pants.primaryColor);
    pantsMat.roughness = pants.roughness ?? 0.72;
    pantsAccentMat.color.set(pants.secondaryColor);

    bootMat.color.set(shoes.primaryColor);
    bootMat.roughness = shoes.roughness ?? 0.45;
    bootAccentMat.color.set(shoes.secondaryColor);
  };

  applyOutfit(initialOutfit);

  const setCustomModel = (model: THREE.Group | null) => {
    if (activeCustomModel) {
      customMountGroup.remove(activeCustomModel);
      disposeCustomRiderObject(activeCustomModel);
      activeCustomModel = null;
    }
    if (model) {
      activeCustomModel = model;
      customMountGroup.add(model);
      customMountGroup.visible = true;
      proceduralGroup.visible = false;
    } else {
      customMountGroup.visible = false;
      proceduralGroup.visible = true;
    }
  };

  const hasCustomModel = () => activeCustomModel !== null;

  const setPoseStanding = (elapsed: number) => {
    if (activeCustomModel) {
      customMountGroup.position.set(0, 0, 0);
      customMountGroup.rotation.set(0, Math.sin(elapsed * 0.6) * 0.04, 0);
      return;
    }

    const breath = Math.sin(elapsed * 2.1) * 0.012;
    pelvis.position.set(0, 0.85, 0);
    pelvis.rotation.set(0, 0, 0);

    torso.rotation.set(0.03 + breath * 0.5, Math.sin(elapsed * 0.6) * 0.04, 0);
    head.rotation.set(-0.03 + Math.sin(elapsed * 0.9) * 0.03, Math.sin(elapsed * 0.5) * 0.12, 0);

    // Gentle scarf flutter in breeze
    scarfTail1.rotation.set(0.18 + Math.sin(elapsed * 2.4) * 0.08, 0, 0.14 + Math.cos(elapsed * 1.9) * 0.06);
    scarfTail2.rotation.set(0.14 + Math.sin(elapsed * 3.1 + 0.8) * 0.1, 0, Math.sin(elapsed * 2.1) * 0.06);

    leftArm.shoulder.rotation.set(0.06, 0, 0.14);
    leftArm.elbow.rotation.set(-0.26, 0, 0);
    rightArm.shoulder.rotation.set(0.04, 0, -0.14);
    rightArm.elbow.rotation.set(-0.22, 0, 0);

    leftLeg.hip.rotation.set(-0.03, 0, 0.06);
    leftLeg.knee.rotation.set(0.06, 0, 0);
    rightLeg.hip.rotation.set(0.05, 0, -0.06);
    rightLeg.knee.rotation.set(0.04, 0, 0);
  };

  const setPoseRiding = (
    bike: BuiltBike,
    speedRatio: number,
    steer: number,
    pitchVel: number,
    wheelie: boolean,
    accelBias = 0,
    elapsed = 0
  ) => {
    const seat = bike.seatMountLocal;
    const isCruiser = seat.y < 0.76;

    if (activeCustomModel) {
      // Position external custom girl model cleanly on saddle with balance lean & weight tuck
      const tuck = 0.24 + speedRatio * 0.18 + accelBias * 0.14 - (wheelie ? 0.18 : 0);
      customMountGroup.position.set(steer * -0.06, seat.y - 0.56, seat.z - 0.08 + accelBias * 0.04);
      customMountGroup.rotation.set(tuck, steer * 0.08, -steer * 0.24);
      return;
    }

    pelvis.position.set(
      steer * -0.075,
      seat.y + 0.025,
      seat.z - (wheelie ? 0.06 : 0) + accelBias * 0.045
    );
    pelvis.rotation.set(0, 0, -steer * 0.18);

    const baseTuck = isCruiser ? 0.08 : seat.y < 0.86 ? 0.54 : 0.32;
    const dynamicTuck =
      baseTuck +
      speedRatio * 0.2 +
      accelBias * 0.18 -
      (wheelie ? 0.24 : 0) +
      THREE.MathUtils.clamp(pitchVel * 0.08, -0.25, 0.25);

    torso.rotation.set(dynamicTuck, steer * 0.12, -steer * 0.24);
    head.rotation.set(-dynamicTuck * 0.74, -steer * 0.14, steer * 0.16);

    // Flowing red scarf trails backward and flutters dynamically with bike speed!
    const flutterAmp = 0.14 + speedRatio * 0.34;
    const liftAngle = 0.35 + speedRatio * 0.88;
    scarfTail1.rotation.set(
      liftAngle + Math.sin(elapsed * (6 + speedRatio * 10)) * flutterAmp,
      steer * 0.25,
      0.16 + Math.cos(elapsed * (5 + speedRatio * 8)) * (flutterAmp * 0.65)
    );
    scarfTail2.rotation.set(
      0.22 + Math.sin(elapsed * (8 + speedRatio * 12) + 1.1) * (flutterAmp * 1.15),
      0,
      Math.sin(elapsed * (7 + speedRatio * 9)) * (flutterAmp * 0.6)
    );

    const armReachX = (isCruiser ? -0.92 : -0.76 - speedRatio * 0.14) - accelBias * 0.1;
    leftArm.shoulder.rotation.set(armReachX, 0.12, 0.2);
    leftArm.elbow.rotation.set(-0.52 + speedRatio * 0.14 + accelBias * 0.08, 0, 0);
    rightArm.shoulder.rotation.set(armReachX, -0.12, -0.2);
    rightArm.elbow.rotation.set(-0.52 + speedRatio * 0.14, 0, 0);

    const hipPitch = isCruiser ? -1.02 : -0.74;
    const kneeBend = isCruiser ? 0.92 : 1.34;
    leftLeg.hip.rotation.set(hipPitch, 0.14, 0.2);
    leftLeg.knee.rotation.set(kneeBend, 0, 0);
    rightLeg.hip.rotation.set(hipPitch, -0.14, -0.2);
    rightLeg.knee.rotation.set(kneeBend, 0, 0);
  };

  return {
    root,
    pelvis,
    torso,
    head,
    mxPeak,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    applyOutfit,
    setCustomModel,
    hasCustomModel,
    setPoseStanding,
    setPoseRiding,
    dispose: () => {
      if (activeCustomModel) {
        disposeCustomRiderObject(activeCustomModel);
        activeCustomModel = null;
      }
      disposables.geometries.forEach((g) => g.dispose());
      disposables.materials.forEach((m) => m.dispose());
    },
  };
}
