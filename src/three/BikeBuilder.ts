import * as THREE from 'three';
import { BikeCategory, BikeSpec } from '../types/game';
import { ProceduralTexturePack } from './textures';

export interface BuiltBike {
  root: THREE.Group;
  chassisGroup: THREE.Group;
  steeringPivot: THREE.Group;
  frontForkLower: THREE.Group;
  frontWheelSpin: THREE.Group;
  rearSwingarm: THREE.Group;
  rearWheelSpin: THREE.Group;
  shockSpring: THREE.Mesh;
  kickstand: THREE.Group;
  exhaustTipWorldLocal: THREE.Vector3;
  seatMountLocal: THREE.Vector3;
  gripMountLocal: THREE.Vector3;
  footpegLocal: THREE.Vector3;
  dispose: () => void;
}

function createBeveledShape(points: [number, number][], depth: number, bevel = 0.02): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 12,
  });
  geo.translate(0, 0, -depth / 2);
  // Rotate so X-Y profile sits in Z-Y plane (length along Z, height along Y, width along X)
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createWheel(
  radius: number,
  width: number,
  rimColor: string,
  spokeCount: number,
  isKnobby: boolean,
  textures: ProceduralTexturePack,
  disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[] }
): THREE.Group {
  const wheel = new THREE.Group();

  const tubeRadius = isKnobby ? width * 0.44 : width * 0.46;
  const torusRadius = radius - tubeRadius;

  // Tire rubber with realistic profile
  const tireGeo = new THREE.TorusGeometry(torusRadius, tubeRadius, 18, 36);
  tireGeo.rotateY(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({
    map: isKnobby ? textures.knobbyTireMap : textures.slickTireMap,
    normalMap: isKnobby ? textures.knobbyTireNormal : undefined,
    normalScale: new THREE.Vector2(1.4, 1.4),
    color: 0x222428,
    roughness: 0.86,
    metalness: 0.05,
  });
  disposables.geometries.push(tireGeo);
  disposables.materials.push(tireMat);
  const tireMesh = new THREE.Mesh(tireGeo, tireMat);
  tireMesh.castShadow = true;
  tireMesh.receiveShadow = true;
  wheel.add(tireMesh);

  // Knobby lugs for dirt/mountain bikes
  if (isKnobby) {
    const lugGeo = new THREE.BoxGeometry(width * 0.85, 0.018, 0.032);
    disposables.geometries.push(lugGeo);
    const lugCount = 24;
    for (let i = 0; i < lugCount; i++) {
      const a = (i / lugCount) * Math.PI * 2;
      const lug = new THREE.Mesh(lugGeo, tireMat);
      lug.position.set(
        (i % 2 === 0 ? 0.012 : -0.012),
        Math.cos(a) * (radius - 0.004),
        Math.sin(a) * (radius - 0.004)
      );
      lug.rotation.x = a;
      wheel.add(lug);
    }
  }

  // Rim outer ring
  const rimRadius = torusRadius - tubeRadius * 0.65;
  const rimGeo = new THREE.CylinderGeometry(rimRadius, rimRadius, width * 0.58, 28, 1, true);
  rimGeo.rotateZ(Math.PI / 2);
  const rimMat = new THREE.MeshStandardMaterial({
    color: rimColor,
    roughness: 0.24,
    metalness: 0.85,
    side: THREE.DoubleSide,
  });
  disposables.geometries.push(rimGeo);
  disposables.materials.push(rimMat);
  const rimMesh = new THREE.Mesh(rimGeo, rimMat);
  wheel.add(rimMesh);

  // Spokes
  const spokeGeo = new THREE.CylinderGeometry(0.007, 0.009, rimRadius * 1.92, 6);
  const spokeMat = new THREE.MeshStandardMaterial({
    color: isKnobby ? 0xd1d5db : rimColor,
    roughness: 0.22,
    metalness: 0.88,
  });
  disposables.geometries.push(spokeGeo);
  disposables.materials.push(spokeMat);
  for (let i = 0; i < spokeCount; i++) {
    const angle = (i / spokeCount) * Math.PI;
    const spoke = new THREE.Mesh(spokeGeo, spokeMat);
    spoke.rotation.x = angle;
    wheel.add(spoke);
  }

  // Center Hub
  const hubGeo = new THREE.CylinderGeometry(0.055, 0.055, width * 0.72, 16);
  hubGeo.rotateZ(Math.PI / 2);
  const hubMat = new THREE.MeshStandardMaterial({
    color: 0x3f4450,
    roughness: 0.3,
    metalness: 0.85,
  });
  disposables.geometries.push(hubGeo);
  disposables.materials.push(hubMat);
  const hub = new THREE.Mesh(hubGeo, hubMat);
  wheel.add(hub);

  // Vented Brake Disc Rotor
  const rotorRadius = rimRadius * 0.74;
  const rotorGeo = new THREE.RingGeometry(rotorRadius * 0.52, rotorRadius, 24);
  rotorGeo.rotateY(Math.PI / 2);
  const rotorMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.28,
    metalness: 0.92,
    side: THREE.DoubleSide,
  });
  disposables.geometries.push(rotorGeo);
  disposables.materials.push(rotorMat);
  const rotor = new THREE.Mesh(rotorGeo, rotorMat);
  rotor.position.x = width * 0.36;
  wheel.add(rotor);

  return wheel;
}

export function buildBike(spec: BikeSpec, textures: ProceduralTexturePack): BuiltBike {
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

  const g = spec.geometry;
  const halfWb = g.wheelbase * 0.5;

  // Materials with clear roughness & metalness contrast (>= 0.25 difference)
  const paintMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: spec.primaryColor,
      roughness: 0.16,
      metalness: 0.48,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    })
  );
  const secondaryMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: spec.secondaryColor,
      roughness: 0.45,
      metalness: 0.18,
    })
  );
  const accentMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: spec.accentColor,
      roughness: 0.2,
      metalness: 0.35,
      clearcoat: 0.8,
    })
  );
  const carbonMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.carbonMap,
      normalMap: textures.carbonNormal,
      color: 0xffffff,
      roughness: 0.36,
      metalness: 0.25,
    })
  );
  const frameMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: spec.frameColor,
      roughness: 0.28,
      metalness: 0.82,
    })
  );
  const forkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: spec.forkColor,
      roughness: 0.18,
      metalness: 0.9,
    })
  );
  const chromeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe5e7eb,
      roughness: 0.1,
      metalness: 0.96,
    })
  );
  const engineMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2b303a,
      roughness: 0.48,
      metalness: 0.72,
    })
  );
  const seatMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: spec.category === BikeCategory.HEAVY ? 0x451a03 : 0x16181c,
      roughness: 0.84,
      metalness: 0.02,
    })
  );
  const headlightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xe0f2fe,
      emissiveIntensity: 1.8,
      roughness: 0.1,
      metalness: 0.1,
    })
  );
  const taillightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 1.6,
      roughness: 0.2,
    })
  );

  const root = new THREE.Group();
  const chassisGroup = new THREE.Group();
  root.add(chassisGroup);

  // --- 1. REAR WHEEL & SWINGARM ---
  const rearSwingarm = new THREE.Group();
  const swingarmPivotY = g.wheelRadiusRear + 0.08;
  const swingarmPivotZ = -0.14;
  rearSwingarm.position.set(0, swingarmPivotY, swingarmPivotZ);
  chassisGroup.add(rearSwingarm);

  const rearAxleOffsetZ = -halfWb - swingarmPivotZ;
  const rearAxleOffsetY = g.wheelRadiusRear - swingarmPivotY;

  // Dual swingarm spars
  const swingLength = Math.hypot(rearAxleOffsetZ, rearAxleOffsetY);
  const swingGeo = trackGeo(new THREE.BoxGeometry(0.038, 0.068, swingLength));
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(swingGeo, frameMat);
    arm.position.set(side * (g.tireWidthRear * 0.68 + 0.03), rearAxleOffsetY * 0.5, rearAxleOffsetZ * 0.5);
    arm.rotation.x = Math.atan2(rearAxleOffsetY, -rearAxleOffsetZ);
    arm.castShadow = true;
    rearSwingarm.add(arm);
  }

  // Chain & Sprocket
  const sprocketGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.014, 18));
  sprocketGeo.rotateZ(Math.PI / 2);
  const sprocket = new THREE.Mesh(sprocketGeo, chromeMat);
  sprocket.position.set(g.tireWidthRear * 0.56, rearAxleOffsetY, rearAxleOffsetZ);
  rearSwingarm.add(sprocket);

  const chainGeo = trackGeo(new THREE.BoxGeometry(0.014, 0.024, swingLength * 0.98));
  const chainTop = new THREE.Mesh(chainGeo, engineMat);
  chainTop.position.set(g.tireWidthRear * 0.56, rearAxleOffsetY * 0.5 + 0.075, rearAxleOffsetZ * 0.5);
  chainTop.rotation.x = Math.atan2(rearAxleOffsetY, -rearAxleOffsetZ);
  const chainBot = new THREE.Mesh(chainGeo, engineMat);
  chainBot.position.set(g.tireWidthRear * 0.56, rearAxleOffsetY * 0.5 - 0.065, rearAxleOffsetZ * 0.5);
  chainBot.rotation.x = Math.atan2(rearAxleOffsetY, -rearAxleOffsetZ);
  rearSwingarm.add(chainTop, chainBot);

  const rearWheelSpin = createWheel(
    g.wheelRadiusRear,
    g.tireWidthRear,
    spec.rimColor,
    g.rimSpokes,
    g.isKnobbyTire,
    textures,
    disposables
  );
  rearWheelSpin.position.set(0, rearAxleOffsetY, rearAxleOffsetZ);
  rearSwingarm.add(rearWheelSpin);

  // Rear Brake Caliper
  const caliperGeo = trackGeo(new THREE.BoxGeometry(0.035, 0.065, 0.085));
  const caliperMat = trackMat(new THREE.MeshStandardMaterial({ color: spec.accentColor, roughness: 0.3, metalness: 0.7 }));
  const rearCaliper = new THREE.Mesh(caliperGeo, caliperMat);
  rearCaliper.position.set(g.tireWidthRear * 0.4, rearAxleOffsetY + 0.12, rearAxleOffsetZ + 0.05);
  rearSwingarm.add(rearCaliper);

  // --- 2. REAR COILOVER SHOCK ABSORBER ---
  const shockGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.32, 12));
  const shockMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: spec.accentColor,
      roughness: 0.3,
      metalness: 0.5,
    })
  );
  const shockSpring = new THREE.Mesh(shockGeo, shockMat);
  shockSpring.position.set(0, swingarmPivotY + 0.14, swingarmPivotZ - 0.12);
  shockSpring.rotation.x = 0.45;
  chassisGroup.add(shockSpring);

  // --- 3. FRONT STEERING ASSEMBLY & INVERTED FORKS ---
  const steeringPivot = new THREE.Group();
  const neckY = g.seatHeight + 0.14;
  const neckZ = halfWb - Math.sin(g.forkAngle) * (g.forkLength * 0.72);
  steeringPivot.position.set(0, neckY, neckZ);
  steeringPivot.rotation.x = -g.forkAngle; // Rake angle forward
  chassisGroup.add(steeringPivot);

  // Upper & Lower Triple Clamps
  const clampGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.032, 0.09));
  const upperClamp = new THREE.Mesh(clampGeo, frameMat);
  upperClamp.position.set(0, 0.04, 0);
  steeringPivot.add(upperClamp);

  const lowerClamp = new THREE.Mesh(clampGeo, frameMat);
  lowerClamp.position.set(0, -0.18, 0);
  steeringPivot.add(lowerClamp);

  // Upper Fork Tubes
  const forkUpperLen = g.forkLength * 0.56;
  const forkUpperGeo = trackGeo(new THREE.CylinderGeometry(0.025, 0.025, forkUpperLen, 12));
  for (const side of [-1, 1]) {
    const tube = new THREE.Mesh(forkUpperGeo, forkMat);
    tube.position.set(side * 0.105, -forkUpperLen * 0.42, 0);
    tube.castShadow = true;
    steeringPivot.add(tube);
  }

  // Lower Fork Sliders + Front Wheel (moves along fork axis on compression!)
  const frontForkLower = new THREE.Group();
  frontForkLower.position.set(0, -forkUpperLen * 0.62, 0);
  steeringPivot.add(frontForkLower);

  const forkLowerLen = g.forkLength * 0.52;
  const forkLowerGeo = trackGeo(new THREE.CylinderGeometry(0.019, 0.019, forkLowerLen, 12));
  for (const side of [-1, 1]) {
    const slider = new THREE.Mesh(forkLowerGeo, chromeMat);
    slider.position.set(side * 0.105, -forkLowerLen * 0.45, 0);
    slider.castShadow = true;
    frontForkLower.add(slider);
  }

  const frontWheelSpin = createWheel(
    g.wheelRadiusFront,
    g.tireWidthFront,
    spec.rimColor,
    g.rimSpokes,
    g.isKnobbyTire,
    textures,
    disposables
  );
  // Position front wheel center accurately relative to neck and ground
  const axleDistAlongFork = (neckY - g.wheelRadiusFront) / Math.cos(g.forkAngle) - forkUpperLen * 0.62;
  frontWheelSpin.position.set(0, -axleDistAlongFork, 0);
  frontForkLower.add(frontWheelSpin);

  // Front Brake Caliper
  const frontCaliper = new THREE.Mesh(caliperGeo, caliperMat);
  frontCaliper.position.set(g.tireWidthFront * 0.45, -axleDistAlongFork + 0.08, -0.11);
  frontForkLower.add(frontCaliper);

  // Front Fender
  if (g.hasHighFender) {
    const beakGeo = createBeveledShape(
      [
        [0, 0],
        [0.34, 0.03],
        [0.42, -0.02],
        [0.12, -0.05],
        [-0.08, -0.02],
      ],
      0.13,
      0.012
    );
    trackGeo(beakGeo);
    const beak = new THREE.Mesh(beakGeo, paintMat);
    beak.position.set(0, -0.22, 0.16);
    beak.castShadow = true;
    steeringPivot.add(beak);
  } else {
    const huggerGeo = trackGeo(
      new THREE.CylinderGeometry(
        g.wheelRadiusFront + 0.035,
        g.wheelRadiusFront + 0.035,
        g.tireWidthFront + 0.03,
        16,
        1,
        true,
        -0.9,
        1.7
      )
    );
    huggerGeo.rotateZ(Math.PI / 2);
    const hugger = new THREE.Mesh(huggerGeo, g.hasFullFairing ? carbonMat : paintMat);
    hugger.position.copy(frontWheelSpin.position);
    frontForkLower.add(hugger);
  }

  // Handlebars + Grips + Levers
  const barPts = [
    new THREE.Vector3(-g.handlebarWidth * 0.5, 0.07, -0.06),
    new THREE.Vector3(-g.handlebarWidth * 0.25, 0.11, 0.0),
    new THREE.Vector3(0, 0.10, 0.02),
    new THREE.Vector3(g.handlebarWidth * 0.25, 0.11, 0.0),
    new THREE.Vector3(g.handlebarWidth * 0.5, 0.07, -0.06),
  ];
  const barCurve = new THREE.CatmullRomCurve3(barPts);
  const barGeo = trackGeo(new THREE.TubeGeometry(barCurve, 20, 0.015, 8, false));
  const barMesh = new THREE.Mesh(barGeo, chromeMat);
  barMesh.position.set(0, 0.03, 0);
  steeringPivot.add(barMesh);

  const gripGeo = trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.12, 10));
  gripGeo.rotateZ(Math.PI / 2);
  const gripMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.9 }));
  for (const side of [-1, 1]) {
    const grip = new THREE.Mesh(gripGeo, gripMat);
    grip.position.set(side * (g.handlebarWidth * 0.44), 0.105, -0.045);
    grip.rotation.y = side * -0.22;
    steeringPivot.add(grip);
  }

  // Headlight / Number Plate
  if (g.hasFullFairing) {
    // Aerodynamic nose cowl + twin headlights + windshield
    const noseGeo = createBeveledShape(
      [
        [-0.08, -0.18],
        [0.24, -0.14],
        [0.34, -0.03],
        [0.16, 0.16],
        [-0.06, 0.14],
      ],
      0.34,
      0.03
    );
    trackGeo(noseGeo);
    const nose = new THREE.Mesh(noseGeo, paintMat);
    nose.position.set(0, -0.04, 0.16);
    nose.castShadow = true;
    steeringPivot.add(nose);

    const eyeGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.035, 0.05));
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(eyeGeo, headlightMat);
      eye.position.set(side * 0.09, -0.05, 0.42);
      eye.rotation.y = side * -0.25;
      steeringPivot.add(eye);
    }

    if (g.hasWindshield) {
      const shieldGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.19, 0.24, 14, 1, true, -0.8, 1.6));
      const shieldMat = trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0x0f172a,
          roughness: 0.08,
          metalness: 0.1,
          transparent: true,
          opacity: 0.55,
          clearcoat: 1.0,
        })
      );
      const shield = new THREE.Mesh(shieldGeo, shieldMat);
      shield.position.set(0, 0.14, 0.2);
      shield.rotation.x = 0.65;
      steeringPivot.add(shield);
    }
  } else {
    // MX Number Plate / Cruiser Round Lamp
    if (spec.category === BikeCategory.HEAVY) {
      const lampHousingGeo = trackGeo(new THREE.CylinderGeometry(0.1, 0.08, 0.13, 18));
      lampHousingGeo.rotateX(Math.PI / 2);
      const lampHousing = new THREE.Mesh(lampHousingGeo, chromeMat);
      lampHousing.position.set(0, -0.06, 0.15);
      steeringPivot.add(lampHousing);

      const lensGeo = trackGeo(new THREE.CircleGeometry(0.092, 18));
      const lens = new THREE.Mesh(lensGeo, headlightMat);
      lens.position.set(0, -0.06, 0.218);
      steeringPivot.add(lens);
    } else {
      const plateGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.24, 0.04));
      const plate = new THREE.Mesh(plateGeo, secondaryMat);
      plate.position.set(0, -0.04, 0.10);
      steeringPivot.add(plate);

      const ledGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.05, 0.03));
      const led = new THREE.Mesh(ledGeo, headlightMat);
      led.position.set(0, -0.06, 0.12);
      steeringPivot.add(led);
    }
  }

  // --- 4. CHASSIS FRAME & DETAILED ENGINE ---
  // Engine block core + cylinder head + cooling fins
  const crankGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.24, 0.34));
  const crank = new THREE.Mesh(crankGeo, engineMat);
  crank.position.set(0, 0.44, -0.02);
  crank.castShadow = true;
  chassisGroup.add(crank);

  // Cylinder(s)
  if (spec.soundType === 'twin' || spec.soundType === 'v4') {
    const cylGeo = trackGeo(new THREE.CylinderGeometry(0.085, 0.085, 0.22, 12));
    for (const ang of [-0.42, 0.42]) {
      const cyl = new THREE.Mesh(cylGeo, engineMat);
      cyl.position.set(0, 0.60, -0.02 + Math.sin(ang) * 0.12);
      cyl.rotation.x = ang;
      cyl.castShadow = true;
      chassisGroup.add(cyl);
    }
  } else {
    const cylGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.20, 0.18));
    const cyl = new THREE.Mesh(cylGeo, engineMat);
    cyl.position.set(0, 0.60, 0.05);
    cyl.rotation.x = 0.24;
    cyl.castShadow = true;
    chassisGroup.add(cyl);
  }

  // Clutch & Stator Covers
  const coverGeo = trackGeo(new THREE.CylinderGeometry(0.105, 0.105, 0.06, 16));
  coverGeo.rotateZ(Math.PI / 2);
  for (const side of [-1, 1]) {
    const cover = new THREE.Mesh(coverGeo, side === 1 ? frameMat : chromeMat);
    cover.position.set(side * 0.15, 0.41, -0.04);
    chassisGroup.add(cover);
  }

  // Radiator
  const radGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.24, 0.05));
  const rad = new THREE.Mesh(radGeo, engineMat);
  rad.position.set(0, 0.62, 0.32);
  rad.rotation.x = -0.25;
  chassisGroup.add(rad);

  // Frame Rails (Trellis / Perimeter / Cruiser)
  const frameCurveL = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.12, neckY - 0.05, neckZ - 0.05),
    new THREE.Vector3(0.15, g.seatHeight - 0.04, 0.08),
    new THREE.Vector3(0.13, swingarmPivotY + 0.05, swingarmPivotZ),
  ]);
  const frameTubeGeo = trackGeo(new THREE.TubeGeometry(frameCurveL, 14, 0.022, 8, false));
  const frameL = new THREE.Mesh(frameTubeGeo, frameMat);
  frameL.castShadow = true;
  chassisGroup.add(frameL);

  const frameR = frameL.clone();
  frameR.scale.x = -1;
  chassisGroup.add(frameR);

  // Rear Subframe
  const subCurveL = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.12, g.seatHeight - 0.06, -0.12),
    new THREE.Vector3(0.09, g.seatHeight + 0.08, -halfWb - 0.08),
  ]);
  const subGeo = trackGeo(new THREE.TubeGeometry(subCurveL, 8, 0.018, 8, false));
  const subL = new THREE.Mesh(subGeo, frameMat);
  const subR = subL.clone();
  subR.scale.x = -1;
  chassisGroup.add(subL, subR);

  // --- 5. FUEL TANK, BODY FAIRINGS & SEAT ---
  const tankGeo = createBeveledShape(
    [
      [-0.18, -0.06],
      [0.18, -0.08],
      [0.34, 0.04],
      [0.24, g.tankHeight],
      [-0.08, g.tankHeight * 0.92],
      [-0.22, 0.05],
    ],
    0.32,
    0.045
  );
  trackGeo(tankGeo);
  const tank = new THREE.Mesh(tankGeo, paintMat);
  tank.position.set(0, g.seatHeight - 0.02, 0.16);
  tank.castShadow = true;
  chassisGroup.add(tank);

  // Seat
  const seatGeo = createBeveledShape(
    [
      [-0.36, 0.02],
      [0.06, -0.04],
      [0.14, 0.02],
      [0.08, 0.07],
      [-0.34, 0.11],
    ],
    0.23,
    0.025
  );
  trackGeo(seatGeo);
  const seat = new THREE.Mesh(seatGeo, seatMat);
  seat.position.set(0, g.seatHeight - 0.01, -0.22);
  seat.castShadow = true;
  chassisGroup.add(seat);

  // Tail Cowl + Taillight
  const tailGeo = createBeveledShape(
    [
      [-0.32, 0.06],
      [0.05, 0.0],
      [0.08, 0.06],
      [-0.30, 0.12],
    ],
    0.20,
    0.02
  );
  trackGeo(tailGeo);
  const tail = new THREE.Mesh(tailGeo, paintMat);
  tail.position.set(0, g.seatHeight + 0.02, -0.52);
  tail.castShadow = true;
  chassisGroup.add(tail);

  const tailLampGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.032, 0.03));
  const tailLamp = new THREE.Mesh(tailLampGeo, taillightMat);
  tailLamp.position.set(0, g.seatHeight + 0.08, -0.84);
  chassisGroup.add(tailLamp);

  // Side Fairings (Sports / Superbikes / Racing) vs Radiator Shrouds (MX / Mountain)
  if (g.hasFullFairing) {
    const fairingGeo = createBeveledShape(
      [
        [-0.14, -0.28],
        [0.32, -0.24],
        [0.44, 0.02],
        [0.24, 0.22],
        [-0.12, 0.16],
      ],
      0.04,
      0.018
    );
    trackGeo(fairingGeo);
    for (const side of [-1, 1]) {
      const fPanel = new THREE.Mesh(fairingGeo, paintMat);
      fPanel.position.set(side * 0.19, g.seatHeight - 0.24, 0.22);
      fPanel.castShadow = true;
      chassisGroup.add(fPanel);

      // Aerodynamic carbon winglet for Superbikes & GP Racing
      if (spec.category === BikeCategory.SUPERBIKE || spec.category === BikeCategory.RACING) {
        const wingGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.014, 0.14));
        const wing = new THREE.Mesh(wingGeo, carbonMat);
        wing.position.set(side * 0.24, g.seatHeight - 0.14, 0.45);
        wing.rotation.z = side * -0.18;
        wing.rotation.x = 0.12;
        chassisGroup.add(wing);
      }
    }

    // Belly pan
    const bellyGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.10, 0.62));
    const belly = new THREE.Mesh(bellyGeo, carbonMat);
    belly.position.set(0, 0.26, 0.04);
    chassisGroup.add(belly);
  } else {
    // Tank Radiator Shrouds
    const shroudGeo = createBeveledShape(
      [
        [-0.08, -0.16],
        [0.22, -0.12],
        [0.26, 0.12],
        [-0.04, 0.14],
      ],
      0.03,
      0.01
    );
    trackGeo(shroudGeo);
    for (const side of [-1, 1]) {
      const shroud = new THREE.Mesh(shroudGeo, accentMat);
      shroud.position.set(side * 0.17, g.seatHeight - 0.12, 0.28);
      shroud.rotation.y = side * -0.12;
      shroud.castShadow = true;
      chassisGroup.add(shroud);
    }
  }

  // --- 6. EXHAUST PIPES & MUFFLER(S) ---
  const sides = g.hasDualExhaust ? [-1, 1] : [-1];
  let exhaustTipLocal = new THREE.Vector3(-0.22, 0.56, -0.78);

  for (const side of sides) {
    const headerPts = [
      new THREE.Vector3(side * 0.08, 0.52, 0.16),
      new THREE.Vector3(side * 0.16, 0.26, 0.22),
      new THREE.Vector3(side * 0.18, 0.26, -0.18),
      new THREE.Vector3(side * 0.20, spec.category === BikeCategory.HEAVY ? 0.28 : 0.46, -0.52),
    ];
    const headerCurve = new THREE.CatmullRomCurve3(headerPts);
    const headerGeo = trackGeo(new THREE.TubeGeometry(headerCurve, 18, 0.022, 8, false));
    const header = new THREE.Mesh(headerGeo, chromeMat);
    header.castShadow = true;
    chassisGroup.add(header);

    const mufflerGeo = trackGeo(new THREE.CylinderGeometry(0.048, 0.038, 0.36, 14));
    mufflerGeo.rotateX(Math.PI / 2 - (spec.category === BikeCategory.HEAVY ? 0.04 : 0.32));
    const muffler = new THREE.Mesh(mufflerGeo, spec.category === BikeCategory.HEAVY ? chromeMat : carbonMat);
    const mY = spec.category === BikeCategory.HEAVY ? 0.30 : 0.54;
    muffler.position.set(side * 0.21, mY, -0.66);
    muffler.castShadow = true;
    chassisGroup.add(muffler);

    if (side === -1) {
      exhaustTipLocal = new THREE.Vector3(-0.21, mY + 0.04, -0.84);
    }
  }

  // --- 7. FOOTPEGS & KICKSTAND ---
  const pegGeo = trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 8));
  pegGeo.rotateZ(Math.PI / 2);
  for (const side of [-1, 1]) {
    const peg = new THREE.Mesh(pegGeo, chromeMat);
    peg.position.set(side * 0.22, 0.34, -0.12);
    chassisGroup.add(peg);
  }

  const kickstand = new THREE.Group();
  kickstand.position.set(0.16, 0.30, -0.05);
  const standGeo = trackGeo(new THREE.CylinderGeometry(0.012, 0.01, 0.34, 8));
  const standMesh = new THREE.Mesh(standGeo, frameMat);
  standMesh.position.set(0.05, -0.15, -0.03);
  standMesh.rotation.z = 0.28;
  standMesh.rotation.x = 0.15;
  kickstand.add(standMesh);
  chassisGroup.add(kickstand);

  // Subtle garage lean when kickstand is down is handled externally in engine

  const seatMountLocal = new THREE.Vector3(0, g.seatHeight + 0.02, -0.16);
  const gripMountLocal = new THREE.Vector3(g.handlebarWidth * 0.42, neckY + 0.08, neckZ - 0.05);
  const footpegLocal = new THREE.Vector3(0.22, 0.34, -0.12);

  return {
    root,
    chassisGroup,
    steeringPivot,
    frontForkLower,
    frontWheelSpin,
    rearSwingarm,
    rearWheelSpin,
    shockSpring,
    kickstand,
    exhaustTipWorldLocal: exhaustTipLocal,
    seatMountLocal,
    gripMountLocal,
    footpegLocal,
    dispose: () => {
      disposables.geometries.forEach((geo) => geo.dispose());
      disposables.materials.forEach((mat) => mat.dispose());
    },
  };
}
