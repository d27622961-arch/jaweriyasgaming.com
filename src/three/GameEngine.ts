import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { soundEngine } from '../audio/SoundEngine';
import { getEffectiveBikeStats } from '../data/bikes';
import {
  BikeSpec,
  BikeUpgradeLevels,
  CameraMode,
  GameScreen,
  GarageSubPanel,
  PlayStatus,
  RiderOutfit,
  SurfaceMaterialType,
  TelemetryState,
  TrackSpec,
} from '../types/game';
import { buildBike, BuiltBike } from './BikeBuilder';
import { loadCustomRiderFromFiles, tryLoadBundledGirlModel } from './CustomRiderLoader';
import { buildRider, BuiltRider } from './RiderBuilder';
import { createProceduralTextures, ProceduralTexturePack } from './textures';
import { buildTrack, BuiltTrack, LoopFeature } from './TrackBuilder';

export interface InputState {
  throttle: boolean;
  brake: boolean;
  left: boolean;
  right: boolean;
  pitchUp: boolean;   // Backflip / Wheelie
  pitchDown: boolean; // Frontflip
  nitro: boolean;
}

export interface EngineCallbacks {
  onTelemetry: (t: TelemetryState) => void;
  onCrash: (reason: string, telemetry: TelemetryState) => void;
  onFinish: (telemetry: TelemetryState) => void;
  onCoinCollected: (amount: number) => void;
  onCustomRiderChange?: (label: string | null) => void;
}

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _vec3C = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export class GameEngine {
  private container: HTMLElement;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTexturePack;
  private envMap: THREE.Texture;

  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private softboxLeft: THREE.RectAreaLight | null = null;
  private softboxRight: THREE.RectAreaLight | null = null;

  private garageGroup: THREE.Group;
  private contactShadow: THREE.Mesh;
  private particlePoints: THREE.Points;
  private particlePositions: Float32Array;
  private particleVelocities: Float32Array;
  private particleLife: Float32Array;
  private particleIdx = 0;

  private currentBikeSpec: BikeSpec;
  private currentUpgrades: BikeUpgradeLevels;
  private currentOutfit: RiderOutfit;
  private currentTrackSpec: TrackSpec;

  private builtBike: BuiltBike | null = null;
  private builtRider: BuiltRider;
  private builtTrack: BuiltTrack | null = null;

  private screen: GameScreen = 'garage';
  private subPanel: GarageSubPanel = 'none';
  private playStatus: PlayStatus = 'running';

  // Garage camera orbit state
  private orbitYaw = 0.68;
  private orbitPitch = 0.24;
  private orbitDist = 3.85;
  private targetOrbitYaw = 0.68;
  private targetOrbitPitch = 0.24;
  private targetOrbitDist = 3.85;
  private isDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private autoOrbitPausedUntil = 0;

  // Gameplay physics state
  private bikePos = new THREE.Vector3(0, 0, 0);
  private bikeVel = new THREE.Vector3(0, 0, 0);
  private forwardSpeed = 0;
  private yaw = 0;
  private leanRoll = 0;
  private pitch = 0;
  private pitchVel = 0;
  private spinYawOffset = 0;
  private spinYawVel = 0;
  private steerAngle = 0;
  private airborne = false;
  private airTime = 0;
  private cumulativeFlipRad = 0;
  private cumulativeSpinRad = 0;
  private wheelieTime = 0;
  private suspensionComp = 0;
  private suspensionVel = 0;
  private wheelRotation = 0;
  private nitroFuel = 1.0;

  // Loop state
  private activeLoop: LoopFeature | null = null;
  private loopAngle = 0;
  private loopSpeed = 0;
  private completedLoops = new Set<string>();

  // Crash / Ragdoll state
  private crashTimer = 0;
  private crashNotified = false;
  private riderCrashPos = new THREE.Vector3();
  private riderCrashVel = new THREE.Vector3();
  private riderCrashRot = new THREE.Euler();
  private bikeCrashVel = new THREE.Vector3();
  private bikeCrashRotVel = new THREE.Vector3();
  private cameraShake = 0;
  private hitstopTimer = 0;

  private cameraMode: CameraMode = 'chase';
  private currentSurfaceType: SurfaceMaterialType = 'asphalt';
  private isWetSurface = false;
  private edgeDanger = 0;

  // Run telemetry
  private lastCheckpointZ = 0;
  private stuntScore = 0;
  private runCoins = 0;
  private comboMultiplier = 1;
  private comboDecayTimer = 0;
  private latestStunt: string | null = null;
  private latestStuntPoints = 0;
  private latestStuntTimer = 0;
  private stuntsCount = 0;
  private elapsedRunTime = 0;
  private lastTelemetryPush = 0;

  private input: InputState = {
    throttle: false,
    brake: false,
    left: false,
    right: false,
    pitchUp: false,
    pitchDown: false,
    nitro: false,
  };

  private callbacks: EngineCallbacks;
  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;

  constructor(
    container: HTMLElement,
    initialBike: BikeSpec,
    initialUpgrades: BikeUpgradeLevels,
    initialOutfit: RiderOutfit,
    initialTrack: TrackSpec,
    callbacks: EngineCallbacks
  ) {
    this.container = container;
    this.currentBikeSpec = initialBike;
    this.currentUpgrades = initialUpgrades;
    this.currentOutfit = initialOutfit;
    this.currentTrackSpec = initialTrack;
    this.callbacks = callbacks;

    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0c111a);
    this.scene.fog = new THREE.FogExp2(0x0c111a, 0.022);

    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(52, aspect, 0.15, 420);

    // Mandatory Studio Environment Reflection on all devices
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envMap;
    pmrem.dispose();

    // 3-Point Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0xa5c8e8, 0x3b2f26, 0.72);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff1dc, 2.1);
    this.keyLight.position.set(8, 14, 10);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 85;
    const d = 18;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight(0x60a5fa, 0.95);
    this.rimLight.position.set(-10, 7, -12);
    this.scene.add(this.rimLight);

    if (!this.isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      this.softboxLeft = new THREE.RectAreaLight(0xffffff, 2.8, 5, 2.5);
      this.softboxLeft.position.set(4.5, 3.8, 2.5);
      this.softboxLeft.lookAt(0, 0.7, 0);
      this.scene.add(this.softboxLeft);

      this.softboxRight = new THREE.RectAreaLight(0x93c5fd, 2.2, 5, 2.5);
      this.softboxRight.position.set(-4.5, 3.4, -2.5);
      this.softboxRight.lookAt(0, 0.7, 0);
      this.scene.add(this.softboxRight);
    }

    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());

    // Build Garage Showroom Stage
    this.garageGroup = this.buildGarageStage();
    this.scene.add(this.garageGroup);

    // Contact Shadow Grounding Plane
    const shadowPlaneGeo = new THREE.PlaneGeometry(2.6, 3.4);
    shadowPlaneGeo.rotateX(-Math.PI / 2);
    const shadowPlaneMat = new THREE.MeshBasicMaterial({
      map: this.textures.contactShadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.6,
    });
    this.contactShadow = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    this.contactShadow.position.y = 0.025;
    this.scene.add(this.contactShadow);

    // Pooled Particle System (Exhaust / Dust / Sparks)
    const pCount = 120;
    this.particlePositions = new Float32Array(pCount * 3);
    this.particleVelocities = new Float32Array(pCount * 3);
    this.particleLife = new Float32Array(pCount);
    for (let i = 0; i < pCount; i++) this.particleLife[i] = 0;
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(this.particlePositions, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0xfbbf24,
      size: 0.22,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
    });
    this.particlePoints = new THREE.Points(pGeo, pMat);
    this.particlePoints.frustumCulled = false;
    this.scene.add(this.particlePoints);

    // Build Rider & Initial Bike
    this.builtRider = buildRider(initialOutfit);
    this.scene.add(this.builtRider.root);
    this.loadBikeModel(initialBike);

    // Non-blocking check for /models/girl-blind.obj (uses Girl Toon procedural fallback if absent)
    void tryLoadBundledGirlModel().then((loaded) => {
      if (loaded && !this.disposed) {
        this.builtRider.setCustomModel(loaded.object);
        this.callbacks.onCustomRiderChange?.(loaded.label);
      }
    });

    this.setupGarageLighting();
    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.clock.start();
    this.tick();
  }

  private buildGarageStage(): THREE.Group {
    const g = new THREE.Group();

    // Expansive polished showroom floor
    const floorGeo = new THREE.CircleGeometry(45, 48);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      map: this.textures.garageFloorMap,
      color: 0xffffff,
      roughness: 0.32,
      metalness: 0.25,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.receiveShadow = true;
    g.add(floor);

    // Turntable podium disc
    const podGeo = new THREE.CylinderGeometry(2.35, 2.5, 0.08, 48);
    const podMat = new THREE.MeshStandardMaterial({
      color: 0x1e2430,
      roughness: 0.28,
      metalness: 0.65,
    });
    const pod = new THREE.Mesh(podGeo, podMat);
    pod.position.y = -0.02;
    pod.receiveShadow = true;
    g.add(pod);

    // Glowing showroom turntable ring
    const ringGeo = new THREE.RingGeometry(2.32, 2.42, 64);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.025;
    g.add(ring);

    // Background Garage Truss Columns & Light Strips
    const colGeo = new THREE.BoxGeometry(0.45, 7.5, 0.45);
    const colMat = new THREE.MeshStandardMaterial({
      color: 0x161b24,
      roughness: 0.5,
      metalness: 0.7,
    });
    const stripGeo = new THREE.BoxGeometry(0.12, 4.2, 0.08);
    const stripMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const dist = 12.5;
      const col = new THREE.Mesh(colGeo, colMat);
      col.position.set(Math.cos(ang) * dist, 3.7, Math.sin(ang) * dist);
      col.lookAt(0, 3.7, 0);
      g.add(col);

      const strip = new THREE.Mesh(stripGeo, stripMat);
      strip.position.set(Math.cos(ang) * (dist - 0.25), 3.0, Math.sin(ang) * (dist - 0.25));
      strip.lookAt(0, 3.0, 0);
      g.add(strip);
    }

    return g;
  }

  private loadBikeModel(spec: BikeSpec): void {
    if (this.builtBike) {
      this.scene.remove(this.builtBike.root);
      this.builtBike.dispose();
    }
    this.currentBikeSpec = spec;
    this.builtBike = buildBike(spec, this.textures);
    this.scene.add(this.builtBike.root);

    if (this.screen === 'garage') {
      this.builtBike.root.position.set(-0.22, 0, 0);
      this.builtBike.root.rotation.set(0, 0.15, 0.09); // Slight kickstand lean!
      this.builtBike.kickstand.visible = true;
    }
  }

  public setSelectedBike(spec: BikeSpec, upgrades: BikeUpgradeLevels): void {
    this.currentUpgrades = upgrades;
    if (spec.id !== this.currentBikeSpec.id) {
      this.loadBikeModel(spec);
      soundEngine.playRevBurst(spec.soundType);
    }
  }

  public setUpgrades(upgrades: BikeUpgradeLevels): void {
    this.currentUpgrades = upgrades;
  }

  public setOutfit(outfit: RiderOutfit): void {
    this.currentOutfit = outfit;
    this.builtRider.applyOutfit(outfit);
  }

  public async loadCustomRiderFiles(files: FileList | File[]): Promise<string> {
    const loaded = await loadCustomRiderFromFiles(files);
    if (!this.disposed) {
      this.builtRider.setCustomModel(loaded.object);
      this.callbacks.onCustomRiderChange?.(loaded.label);
    }
    return loaded.label;
  }

  public clearCustomRider(): void {
    this.builtRider.setCustomModel(null);
    this.callbacks.onCustomRiderChange?.(null);
  }

  public setGarageSubPanel(panel: GarageSubPanel): void {
    this.subPanel = panel;
    if (panel === 'customize') {
      // Focus smoothly on the standing rider
      this.targetOrbitYaw = 0.28;
      this.targetOrbitPitch = 0.16;
      this.targetOrbitDist = 3.1;
    } else if (panel === 'upgrade') {
      // Focus low & dramatic on the bike's suspension, wheels, and engine
      this.targetOrbitYaw = 1.15;
      this.targetOrbitPitch = 0.14;
      this.targetOrbitDist = 2.85;
    } else {
      this.targetOrbitYaw = 0.68;
      this.targetOrbitPitch = 0.24;
      this.targetOrbitDist = 3.85;
    }
  }

  public setTrack(track: TrackSpec): void {
    this.currentTrackSpec = track;
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    this.builtRider.head.visible = mode !== 'first-person' || this.screen !== 'playing' || this.playStatus === 'crashed';
  }

  public startRace(track: TrackSpec, bike: BikeSpec, upgrades: BikeUpgradeLevels): void {
    this.currentTrackSpec = track;
    this.currentUpgrades = upgrades;
    if (bike.id !== this.currentBikeSpec.id) {
      this.loadBikeModel(bike);
    }

    // Build track
    if (this.builtTrack) {
      this.scene.remove(this.builtTrack.group);
      this.builtTrack.dispose();
    }
    this.builtTrack = buildTrack(track, this.textures);
    this.scene.add(this.builtTrack.group);

    this.garageGroup.visible = false;
    if (this.softboxLeft) this.softboxLeft.visible = false;
    if (this.softboxRight) this.softboxRight.visible = false;

    this.scene.background = new THREE.Color(track.skyColor);
    this.scene.fog = new THREE.FogExp2(
      track.fogColor,
      track.isJungleStick ? 0.0064 : track.isPlankChallenge ? 0.0042 : 0.0055
    );
    this.hemiLight.intensity = track.isJungleStick ? 0.92 : 0.85;
    this.keyLight.intensity = track.isJungleStick ? 2.55 : 2.35;

    this.screen = 'playing';
    this.builtRider.head.visible = this.cameraMode !== 'first-person';
    this.restartRun();
    soundEngine.startEngine(bike.soundType);
    if (track.isJungleStick) {
      soundEngine.startJungleAmbience();
    } else {
      soundEngine.stopJungleAmbience();
    }
  }

  public returnToGarage(): void {
    soundEngine.stopEngine();
    this.screen = 'garage';
    this.playStatus = 'running';
    this.builtRider.head.visible = true;

    if (this.builtTrack) {
      this.scene.remove(this.builtTrack.group);
      this.builtTrack.dispose();
      this.builtTrack = null;
    }

    this.garageGroup.visible = true;
    if (this.softboxLeft) this.softboxLeft.visible = true;
    if (this.softboxRight) this.softboxRight.visible = true;

    this.setupGarageLighting();
    this.loadBikeModel(this.currentBikeSpec);

    this.builtRider.root.position.set(0.88, 0, -0.05);
    this.builtRider.root.rotation.set(0, -0.25, 0);
    this.builtRider.setPoseStanding(0);
    this.contactShadow.position.set(0, 0.025, 0);
    this.contactShadow.rotation.set(0, 0, 0);
  }

  private setupGarageLighting(): void {
    this.scene.background = new THREE.Color(0x0c111a);
    this.scene.fog = new THREE.FogExp2(0x0c111a, 0.024);
    this.hemiLight.intensity = 0.72;
    this.keyLight.position.set(8, 14, 10);
    this.keyLight.target.position.set(0, 0.7, 0);
    this.keyLight.intensity = 2.1;
  }

  public setPlayStatus(status: PlayStatus): void {
    this.playStatus = status;
    if (status === 'paused') {
      soundEngine.updateEngine(0.1, 0, false);
    }
  }

  public restartRun(): void {
    this.lastCheckpointZ = 0;
    this.stuntScore = 0;
    this.runCoins = 0;
    this.comboMultiplier = 1;
    this.comboDecayTimer = 0;
    this.stuntsCount = 0;
    this.elapsedRunTime = 0;
    this.latestStunt = null;
    this.latestStuntPoints = 0;
    this.completedLoops.clear();
    if (this.builtTrack) {
      this.builtTrack.coins.forEach((c) => (c.collected = false));
    }
    this.resetPhysicsAtZ(0);
  }

  public respawnAtCheckpoint(): void {
    this.resetPhysicsAtZ(this.lastCheckpointZ);
  }

  private resetPhysicsAtZ(z: number): void {
    const startSample = this.builtTrack ? this.builtTrack.sampleSurface(0, z) : null;
    const startY = startSample && startSample.supported ? startSample.y : this.builtTrack ? this.builtTrack.getBaseRoadY(z) : 0;
    const startX = startSample ? startSample.centerX : 0;
    this.bikePos.set(startX, startY, z);
    this.bikeVel.set(0, 0, 0);
    this.forwardSpeed = 0;
    this.yaw = 0;
    this.leanRoll = 0;
    this.pitch = 0;
    this.pitchVel = 0;
    this.spinYawOffset = 0;
    this.spinYawVel = 0;
    this.steerAngle = 0;
    this.airborne = false;
    this.airTime = 0;
    this.cumulativeFlipRad = 0;
    this.cumulativeSpinRad = 0;
    this.wheelieTime = 0;
    this.suspensionComp = 0;
    this.suspensionVel = 0;
    this.nitroFuel = 1.0;
    this.edgeDanger = 0;
    this.isWetSurface = false;
    this.currentSurfaceType = startSample ? startSample.surfaceType : 'asphalt';

    this.activeLoop = null;
    this.loopAngle = 0;
    this.loopSpeed = 0;

    this.crashTimer = 0;
    this.crashNotified = false;
    this.cameraShake = 0;
    this.hitstopTimer = 0;
    this.playStatus = 'running';
    this.builtRider.head.visible = this.cameraMode !== 'first-person';

    if (this.builtBike) {
      this.builtBike.kickstand.visible = false;
      this.builtBike.root.position.copy(this.bikePos);
      this.builtBike.root.rotation.set(0, 0, 0);
    }
    this.pushTelemetry(true);
  }

  public triggerHop(): void {
    if (
      this.screen !== 'playing' ||
      this.playStatus !== 'running' ||
      this.airborne ||
      this.activeLoop ||
      !this.builtTrack?.isPlankChallenge
    ) {
      return;
    }
    this.airborne = true;
    this.airTime = 0;
    this.bikeVel.y = 5.45;
    this.suspensionVel = -3.0;
    soundEngine.playLand(0.45);
  }

  public setInput(partial: Partial<InputState>): void {
    Object.assign(this.input, partial);
  }

  private bindEvents(): void {
    const el = this.renderer.domElement;

    const onPointerDown = (e: PointerEvent) => {
      if (this.screen !== 'garage') return;
      this.isDragging = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.autoOrbitPausedUntil = performance.now() + 4500;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!this.isDragging || this.screen !== 'garage') return;
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.targetOrbitYaw -= dx * 0.008;
      this.targetOrbitPitch = THREE.MathUtils.clamp(this.targetOrbitPitch + dy * 0.006, 0.05, 0.65);
    };
    const onPointerUp = () => {
      this.isDragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      if (this.screen !== 'garage') return;
      this.targetOrbitDist = THREE.MathUtils.clamp(this.targetOrbitDist + e.deltaY * 0.002, 2.3, 5.8);
    };
    const onResize = () => {
      if (this.disposed) return;
      const w = this.container.clientWidth || window.innerWidth;
      const h = Math.max(1, this.container.clientHeight || window.innerHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };

    el.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    el.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('resize', onResize);

    this.cleanupListeners = () => {
      el.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      el.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', onResize);
    };
  }

  private cleanupListeners: () => void = () => {};

  private spawnParticle(x: number, y: number, z: number, vx: number, vy: number, vz: number, life = 0.55): void {
    const idx = this.particleIdx;
    this.particleIdx = (this.particleIdx + 1) % this.particleLife.length;
    this.particlePositions[idx * 3] = x;
    this.particlePositions[idx * 3 + 1] = y;
    this.particlePositions[idx * 3 + 2] = z;
    this.particleVelocities[idx * 3] = vx;
    this.particleVelocities[idx * 3 + 1] = vy;
    this.particleVelocities[idx * 3 + 2] = vz;
    this.particleLife[idx] = life;
  }

  private updateParticles(dt: number): void {
    for (let i = 0; i < this.particleLife.length; i++) {
      if (this.particleLife[i] > 0) {
        this.particleLife[i] -= dt;
        this.particlePositions[i * 3] += this.particleVelocities[i * 3] * dt;
        this.particlePositions[i * 3 + 1] += this.particleVelocities[i * 3 + 1] * dt;
        this.particlePositions[i * 3 + 2] += this.particleVelocities[i * 3 + 2] * dt;
        this.particleVelocities[i * 3 + 1] -= 9.5 * dt;
      } else {
        this.particlePositions[i * 3 + 1] = -999;
      }
    }
    (this.particlePoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }

  private awardStunt(label: string, basePoints: number): void {
    const pts = Math.round(basePoints * this.comboMultiplier);
    const coinBonus = Math.round(pts * 0.08);
    this.stuntScore += pts;
    this.runCoins += coinBonus;
    this.callbacks.onCoinCollected(coinBonus);
    this.comboMultiplier = Math.min(5, +(this.comboMultiplier + 0.5).toFixed(1));
    this.comboDecayTimer = 4.0;
    this.latestStunt = label;
    this.latestStuntPoints = pts;
    this.latestStuntTimer = 2.0;
    this.stuntsCount += 1;
    soundEngine.playStunt();
  }

  private triggerCrash(reason: string): void {
    if (this.playStatus === 'crashed' || this.playStatus === 'finished') return;
    this.playStatus = 'crashed';
    this.builtRider.head.visible = true;
    this.crashTimer = 0;
    this.crashNotified = false;
    this.hitstopTimer = 0.065; // crisp 65ms impact hitstop
    this.cameraShake = 0.85;
    soundEngine.playCrash(!!this.builtTrack?.isJungleStick);
    soundEngine.updateEngine(0.05, 0, false, 0, this.currentSurfaceType);

    // Detach rider for realistic tumbling animation
    this.riderCrashPos.copy(this.bikePos).add(_vec3A.set(0, 1.15, 0.2));
    this.riderCrashVel.set(
      (Math.random() - 0.5) * 6,
      5.2 + Math.min(5, this.forwardSpeed * 0.14),
      Math.max(4, this.forwardSpeed * 0.65)
    );
    this.riderCrashRot.set(this.pitch, this.yaw, this.leanRoll);

    this.bikeCrashVel.set((Math.random() - 0.5) * 4, 3.2, Math.max(3, this.forwardSpeed * 0.5));
    this.bikeCrashRotVel.set(4.5, (Math.random() - 0.5) * 5, 6.2);

    for (let i = 0; i < 36; i++) {
      this.spawnParticle(
        this.bikePos.x,
        this.bikePos.y + 0.4,
        this.bikePos.z,
        (Math.random() - 0.5) * 10,
        2 + Math.random() * 6,
        this.forwardSpeed * 0.3 + (Math.random() - 0.5) * 8,
        0.7
      );
    }

    this.latestStunt = reason;
    this.pushTelemetry(true, reason);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.05);
    const elapsed = this.clock.elapsedTime;

    if (this.screen === 'garage') {
      this.updateGarage(dt, elapsed);
    } else {
      this.updateGameplay(dt, elapsed);
    }

    this.updateParticles(dt);
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateGarage(dt: number, elapsed: number): void {
    if (!this.isDragging && this.subPanel === 'none' && performance.now() > this.autoOrbitPausedUntil) {
      this.targetOrbitYaw += dt * 0.24;
    }

    this.orbitYaw = THREE.MathUtils.damp(this.orbitYaw, this.targetOrbitYaw, 7, dt);
    this.orbitPitch = THREE.MathUtils.damp(this.orbitPitch, this.targetOrbitPitch, 7, dt);
    this.orbitDist = THREE.MathUtils.damp(this.orbitDist, this.targetOrbitDist, 7, dt);

    // Focus target shifts smoothly for Customize vs Upgrade vs Main Showroom
    const focusX = this.subPanel === 'customize' ? 0.72 : this.subPanel === 'upgrade' ? -0.24 : 0.14;
    const focusY = this.subPanel === 'customize' ? 0.96 : this.subPanel === 'upgrade' ? 0.58 : 0.78;

    const camX = focusX + Math.sin(this.orbitYaw) * Math.cos(this.orbitPitch) * this.orbitDist;
    const camY = focusY + Math.sin(this.orbitPitch) * this.orbitDist;
    const camZ = Math.cos(this.orbitYaw) * Math.cos(this.orbitPitch) * this.orbitDist;

    this.camera.position.set(camX, Math.max(0.35, camY), camZ);
    this.camera.lookAt(focusX, focusY, 0);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 44, 6, dt);
    this.camera.updateProjectionMatrix();

    // Stand rider next to selected bike with subtle idle breathing
    this.builtRider.root.position.set(0.88, 0, -0.05);
    this.builtRider.root.rotation.set(0, -0.28, 0);
    this.builtRider.setPoseStanding(elapsed);

    if (this.builtBike) {
      this.builtBike.root.position.set(-0.22, 0, 0);
      this.builtBike.root.rotation.set(0, 0.15, 0.09);
      this.builtBike.steeringPivot.rotation.y = 0.24;
      this.builtBike.chassisGroup.position.y = 0;
    }
    this.contactShadow.position.set(-0.1, 0.025, 0);
  }

  private updateGameplay(dt: number, elapsed: number): void {
    if (!this.builtBike || !this.builtTrack) return;

    if (this.playStatus === 'paused' || this.playStatus === 'finished') {
      this.builtTrack.update(elapsed);
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    // --- CRASH TUMBLING ANIMATION ---
    if (this.playStatus === 'crashed') {
      this.crashTimer += dt;
      this.builtTrack.update(elapsed);

      // Rider ragdoll tumble
      this.riderCrashVel.y -= 18 * dt;
      this.riderCrashPos.addScaledVector(this.riderCrashVel, dt);
      const rSurf = this.builtTrack.sampleSurface(this.riderCrashPos.x, this.riderCrashPos.z);
      if (this.riderCrashPos.y < rSurf.y + 0.25) {
        this.riderCrashPos.y = rSurf.y + 0.25;
        this.riderCrashVel.y = Math.abs(this.riderCrashVel.y) * 0.35;
        this.riderCrashVel.z *= 0.88;
        this.riderCrashVel.x *= 0.88;
      }
      this.riderCrashRot.x += dt * 7.5 * Math.min(1, Math.abs(this.riderCrashVel.z) * 0.15);
      this.riderCrashRot.z += dt * 5.2 * Math.min(1, Math.abs(this.riderCrashVel.z) * 0.15);
      this.builtRider.root.position.copy(this.riderCrashPos);
      this.builtRider.root.rotation.copy(this.riderCrashRot);

      // Bike slide & tumble
      this.bikeCrashVel.y -= 20 * dt;
      this.bikePos.addScaledVector(this.bikeCrashVel, dt);
      const bSurf = this.builtTrack.sampleSurface(this.bikePos.x, this.bikePos.z);
      if (this.bikePos.y < bSurf.y + 0.32) {
        this.bikePos.y = bSurf.y + 0.32;
        this.bikeCrashVel.y = Math.abs(this.bikeCrashVel.y) * 0.28;
        this.bikeCrashVel.z *= 0.9;
        this.bikeCrashVel.x *= 0.9;
      }
      this.builtBike.root.position.copy(this.bikePos);
      this.builtBike.root.rotation.x += this.bikeCrashRotVel.x * dt;
      this.builtBike.root.rotation.z += this.bikeCrashRotVel.z * dt;
      this.bikeCrashRotVel.multiplyScalar(0.96);

      // Camera watches crash with decaying shake
      this.cameraShake = Math.max(0, this.cameraShake - dt * 1.4);
      const shakeX = (Math.random() - 0.5) * this.cameraShake * 0.5;
      const shakeY = (Math.random() - 0.5) * this.cameraShake * 0.5;
      this.camera.position.set(
        this.riderCrashPos.x + shakeX,
        this.riderCrashPos.y + 2.8 + shakeY,
        this.riderCrashPos.z - 6.2
      );
      this.camera.lookAt(this.riderCrashPos.x, this.riderCrashPos.y + 0.4, this.riderCrashPos.z + 1.0);

      if (this.crashTimer > 1.55 && !this.crashNotified) {
        this.crashNotified = true;
        this.callbacks.onCrash(this.latestStunt || 'WIPEOUT!', this.buildTelemetrySnapshot());
      }
      return;
    }

    // --- ACTIVE RACING & STUNT SIMULATION ---
    this.elapsedRunTime += dt;
    this.builtTrack.update(elapsed);
    this.builtTrack.updateDynamicObstacles(elapsed, dt, this.bikePos.z, !this.airborne);

    if (this.comboDecayTimer > 0) {
      this.comboDecayTimer -= dt;
      if (this.comboDecayTimer <= 0) this.comboMultiplier = 1;
    }
    if (this.latestStuntTimer > 0) {
      this.latestStuntTimer -= dt;
      if (this.latestStuntTimer <= 0) this.latestStunt = null;
    }

    const stats = getEffectiveBikeStats(this.currentBikeSpec, this.currentUpgrades);
    const isPlankMode = this.builtTrack.isPlankChallenge;
    const isJungleMode = this.builtTrack.isJungleStick;
    const maxSpeedMs = isJungleMode
      ? 19 + (stats.speed / 100) * 14 // technical trials speeds ~68–118 km/h max for ultra-thin sticks
      : isPlankMode
      ? 24 + (stats.speed / 100) * 18
      : 34 + (stats.speed / 100) * 38;
    const accelRate = (isJungleMode ? 9.5 : isPlankMode ? 11 : 13) + (stats.power / 100) * (isJungleMode ? 10.5 : isPlankMode ? 14 : 20);
    const brakeRate = (isJungleMode ? 24 : 20) + (stats.brakes / 100) * 28;
    const rotRate = 3.2 + (stats.rotation / 100) * 3.0;
    const tireGrip = (0.85 + (this.currentUpgrades.tires - 1) * 0.14) * (this.isWetSurface ? 0.72 : 1.0);
    const suspStrength = 1.0 + (this.currentUpgrades.suspension - 1) * 0.18;

    // Nitro regeneration & boost
    const nitroActive = this.input.nitro && this.nitroFuel > 0.02 && this.forwardSpeed > 4;
    if (nitroActive) {
      this.nitroFuel = Math.max(0, this.nitroFuel - dt * 0.34);
    } else {
      this.nitroFuel = Math.min(1, this.nitroFuel + dt * 0.1);
    }

    // Check 360° Loop Entry!
    if (!this.activeLoop && !this.airborne) {
      for (const loop of this.builtTrack.loops) {
        if (
          !this.completedLoops.has(loop.id) &&
          Math.abs(this.bikePos.z - loop.zCenter) < 1.8 &&
          this.bikePos.x >= loop.xMin &&
          this.bikePos.x <= loop.xMax &&
          this.forwardSpeed >= 19
        ) {
          this.activeLoop = loop;
          this.loopAngle = 0;
          this.loopSpeed = Math.max(24, this.forwardSpeed * 1.12);
          break;
        }
      }
    }

    // --- LOOP TRAVERSAL PHYSICS ---
    if (this.activeLoop) {
      const loop = this.activeLoop;
      const baseY = this.builtTrack.getBaseRoadY(loop.zCenter);
      if (this.input.throttle || nitroActive) {
        this.loopSpeed = Math.min(maxSpeedMs * 1.18, this.loopSpeed + accelRate * 0.55 * dt);
      }
      this.loopSpeed -= Math.sin(this.loopAngle) * 7.5 * dt;

      if (this.loopSpeed < 12 && this.loopAngle > Math.PI * 0.5 && this.loopAngle < Math.PI * 1.5) {
        this.activeLoop = null;
        this.triggerCrash('STALLED IN LOOP!');
        return;
      }

      const angularStep = (this.loopSpeed / loop.radius) * dt;
      this.loopAngle += angularStep;

      if (this.loopAngle >= Math.PI * 2) {
        this.completedLoops.add(loop.id);
        this.activeLoop = null;
        this.bikePos.y = baseY;
        this.bikePos.z = loop.zCenter + 2.0;
        this.forwardSpeed = Math.max(24, this.loopSpeed);
        this.pitch = 0;
        this.awardStunt('360° LOOP-DE-LOOP', 800);
      } else {
        const u = this.loopAngle / (Math.PI * 2);
        const cx = (loop.xMin + loop.xMax) * 0.5 + (u - 0.5) * 1.4;
        this.bikePos.x = THREE.MathUtils.damp(this.bikePos.x, cx, 8, dt);
        this.bikePos.y = baseY + loop.radius * (1 - Math.cos(this.loopAngle));
        this.bikePos.z = loop.zCenter + loop.radius * Math.sin(this.loopAngle);
        this.pitch = -this.loopAngle;
        this.forwardSpeed = this.loopSpeed;
      }
    } else {
      // --- STANDARD GROUND + AIRBORNE PHYSICS ---
      const steerInput = (this.input.left ? 1 : 0) - (this.input.right ? 1 : 0);

      if (!this.airborne) {
        if (this.input.throttle || nitroActive) {
          const boostMul = nitroActive ? 1.35 : 1.0;
          const cap = maxSpeedMs * boostMul;
          this.forwardSpeed += accelRate * boostMul * dt;
          if (this.forwardSpeed > cap) {
            this.forwardSpeed = THREE.MathUtils.damp(this.forwardSpeed, cap, 3, dt);
          }
        } else if (this.input.brake) {
          this.forwardSpeed = Math.max(-3.5, this.forwardSpeed - brakeRate * dt);
        } else {
          this.forwardSpeed *= Math.max(0, 1 - dt * (isPlankMode ? 0.52 : 0.36));
        }

        // Precision Micro-Steering on Ultra-Thin Jungle Sticks vs Planks vs Highway
        const speedSteerScale = isJungleMode
          ? THREE.MathUtils.clamp(this.forwardSpeed / 3.8, 0.42, 1.0)
          : isPlankMode
          ? THREE.MathUtils.clamp(this.forwardSpeed / 6, 0.35, 1.0)
          : THREE.MathUtils.clamp(this.forwardSpeed / 12, 0.25, 1.0);
        const maxSteerYaw = isJungleMode ? 0.25 : isPlankMode ? 0.28 : 0.42;
        const targetYaw = steerInput * maxSteerYaw * speedSteerScale * tireGrip;
        this.yaw = THREE.MathUtils.damp(this.yaw, targetYaw, isJungleMode ? 12 : isPlankMode ? 11 : 8, dt);
        this.steerAngle = THREE.MathUtils.damp(
          this.steerAngle,
          steerInput * (isJungleMode ? 0.24 : isPlankMode ? 0.26 : 0.34),
          11,
          dt
        );

        const targetRoll = -steerInput * (isJungleMode ? 0.32 : isPlankMode ? 0.36 : 0.52) * speedSteerScale;
        this.leanRoll = THREE.MathUtils.damp(this.leanRoll, targetRoll, 9, dt);

        if (this.input.pitchUp && this.forwardSpeed > 10) {
          this.pitch = THREE.MathUtils.damp(this.pitch, -0.46, 6, dt);
          this.wheelieTime += dt;
          if (this.wheelieTime > 1.25) {
            this.awardStunt('SICK WHEELIE', 180);
            this.wheelieTime = 0;
          }
        } else {
          this.wheelieTime = 0;
        }
      } else {
        const pitchInput = (this.input.pitchDown ? 1 : 0) - (this.input.pitchUp ? 1 : 0);
        if (pitchInput !== 0) {
          this.pitchVel = THREE.MathUtils.damp(this.pitchVel, pitchInput * rotRate, 10, dt);
        } else {
          this.pitchVel = THREE.MathUtils.damp(this.pitchVel, 0, 5, dt);
        }
        this.pitch += this.pitchVel * dt;
        this.cumulativeFlipRad += this.pitchVel * dt;

        if (steerInput !== 0) {
          this.spinYawVel = THREE.MathUtils.damp(this.spinYawVel, steerInput * rotRate * (isPlankMode ? 0.65 : 1.15), 9, dt);
        } else {
          this.spinYawVel = THREE.MathUtils.damp(this.spinYawVel, 0, 5, dt);
        }
        this.spinYawOffset += this.spinYawVel * dt;
        this.cumulativeSpinRad += Math.abs(this.spinYawVel * dt);

        this.leanRoll = THREE.MathUtils.damp(this.leanRoll, -steerInput * 0.35, 6, dt);
      }

      // Advance X/Z velocity
      this.bikeVel.x = Math.sin(this.yaw) * this.forwardSpeed;
      this.bikeVel.z = Math.cos(this.yaw) * this.forwardSpeed;
      this.bikePos.x += this.bikeVel.x * dt;
      this.bikePos.z += this.bikeVel.z * dt;

      // Lateral road bounds only for standard highway tracks
      if (!isPlankMode && Math.abs(this.bikePos.x) > 13.5) {
        if (this.forwardSpeed > 26 && Math.abs(this.bikePos.x) > 15.5) {
          this.triggerCrash('OFF-TRACK GUARDRAIL CRASH!');
          return;
        }
        this.bikePos.x = THREE.MathUtils.clamp(this.bikePos.x, -13.5, 13.5);
        this.yaw *= 0.4;
        this.forwardSpeed *= 0.92;
      }

      // Dual-wheel contact sampling for realistic plank/stick edge slip!
      const halfWb = this.currentBikeSpec.geometry.wheelbase * 0.48;
      const frontX = this.bikePos.x + Math.sin(this.yaw) * halfWb;
      const frontZ = this.bikePos.z + Math.cos(this.yaw) * halfWb;
      const rearX = this.bikePos.x - Math.sin(this.yaw) * halfWb;
      const rearZ = this.bikePos.z - Math.cos(this.yaw) * halfWb;

      const surf = this.builtTrack.sampleSurface(this.bikePos.x, this.bikePos.z);
      const frontSurf = this.builtTrack.sampleSurface(frontX, frontZ);
      const rearSurf = this.builtTrack.sampleSurface(rearX, rearZ);

      this.currentSurfaceType = surf.surfaceType;
      this.isWetSurface = surf.isWet;

      if (isPlankMode && surf.supported && !this.airborne) {
        this.edgeDanger = THREE.MathUtils.clamp(
          Math.abs(this.bikePos.x - surf.centerX) / Math.max(0.16, surf.halfWidth),
          0,
          1
        );
        // Round bamboo/branch camber nudges lateral slip if off-center (amplified on wet mossy sticks!)
        if (surf.lateralSlope !== 0) {
          this.bikePos.x += surf.lateralSlope * dt * (surf.isWet ? 1.85 : 1.35);
          this.leanRoll = THREE.MathUtils.damp(this.leanRoll, -surf.lateralSlope * 0.9, 8, dt);
        }
        // Extra subtle lateral slide when turning hard on slippery wet waterfall branches
        if (surf.isWet && Math.abs(steerInput) > 0.1 && this.forwardSpeed > 8) {
          this.bikePos.x -= steerInput * dt * 0.42;
        }
      } else {
        this.edgeDanger = 0;
        this.isWetSurface = false;
      }

      // Off-road dust or tire acceleration dust puffs
      if (!this.airborne && ((this.input.throttle && this.forwardSpeed > 6) || !surf.onRoad)) {
        if (Math.random() < (surf.onRoad ? 0.28 : 0.6)) {
          this.spawnParticle(
            this.bikePos.x + (Math.random() - 0.5) * 0.25,
            this.bikePos.y + 0.12,
            this.bikePos.z - 0.75,
            (Math.random() - 0.5) * 1.8,
            0.8 + Math.random() * 1.5,
            -this.forwardSpeed * 0.2,
            0.42
          );
        }
      }

      if (!surf.onRoad && !isPlankMode && !this.airborne) {
        this.forwardSpeed *= 1 - dt * 0.55;
      }

      const prevY = this.bikePos.y;
      const wasAirborne = this.airborne;
      const hasTireSupport = !isPlankMode || surf.supported || (frontSurf.supported && rearSurf.supported);

      if (this.airborne || !hasTireSupport || prevY > surf.y + 0.22) {
        if (!this.airborne && isPlankMode && !surf.supported) {
          // Tire slipped off plank edge -> slight lateral tilt!
          const slipDir = this.bikePos.x >= surf.centerX ? -1 : 1;
          this.leanRoll += slipDir * dt * 3.5;
        }
        this.airborne = true;
        this.airTime += dt;
        this.bikeVel.y -= 19.6 * dt;
        this.bikePos.y += this.bikeVel.y * dt;

        // Canyon / Jungle River abyss fall trigger
        if (isPlankMode && (!surf.supported && this.bikePos.y < this.builtTrack.getBaseRoadY(this.bikePos.z) - 4.0 || this.bikePos.y <= surf.canyonFloorY + 0.5)) {
          this.triggerCrash(isJungleMode ? 'FELL INTO JUNGLE RIVER!' : 'SLIPPED INTO CANYON!');
          return;
        }

        // Check landing onto supported deck/road
        if (hasTireSupport && this.bikePos.y <= surf.y && this.bikePos.y >= surf.y - 2.2) {
          this.bikePos.y = surf.y;
          const impactVy = Math.abs(this.bikeVel.y);
          this.bikeVel.y = 0;
          this.airborne = false;

          const relPitch = Math.atan2(Math.sin(this.pitch - surf.slopeAngle), Math.cos(this.pitch - surf.slopeAngle));
          const relSpin = Math.atan2(Math.sin(this.spinYawOffset), Math.cos(this.spinYawOffset));

          const maxSafeAngle = 1.18 + (suspStrength - 1) * 0.22;
          if (Math.abs(relPitch) > maxSafeAngle || Math.abs(relSpin) > 1.35) {
            this.triggerCrash('HARD LANDING WIPEOUT!');
            return;
          }

          this.suspensionVel = -Math.min(4.5, impactVy * 0.45 / suspStrength);
          soundEngine.playLand(impactVy / 14);
          this.cameraShake = Math.min(0.45, impactVy * 0.025);

          // Landing dust burst
          for (let k = 0; k < 8; k++) {
            this.spawnParticle(
              this.bikePos.x + (Math.random() - 0.5) * 0.5,
              this.bikePos.y + 0.1,
              this.bikePos.z,
              (Math.random() - 0.5) * 3.5,
              1.2 + Math.random() * 2,
              (Math.random() - 0.5) * 3,
              0.38
            );
          }

          const backflips = Math.floor(Math.max(0, -this.cumulativeFlipRad + 0.85) / (Math.PI * 2));
          const frontflips = Math.floor(Math.max(0, this.cumulativeFlipRad + 0.85) / (Math.PI * 2));
          const spins = Math.floor((this.cumulativeSpinRad + 0.9) / (Math.PI * 2));

          if (backflips > 0) {
            this.awardStunt(backflips > 1 ? `DOUBLE BACKFLIP x${backflips}` : 'BACKFLIP', 500 * backflips);
          } else if (frontflips > 0) {
            this.awardStunt(frontflips > 1 ? `DOUBLE FRONTFLIP x${frontflips}` : 'FRONTFLIP', 550 * frontflips);
          } else if (spins > 0) {
            this.awardStunt('360° AERIAL SPIN', 400 * spins);
          } else if (this.airTime > 0.9) {
            this.awardStunt(isPlankMode ? 'CANYON GAP CLEAR' : 'BIG AIR', Math.round(this.airTime * 220));
          }

          this.airTime = 0;
          this.cumulativeFlipRad = 0;
          this.cumulativeSpinRad = 0;
          this.spinYawOffset = 0;
          this.spinYawVel = 0;
          this.pitchVel = 0;
          this.pitch = surf.slopeAngle;
        }
      } else {
        // Grounded: check ramp launch
        const nextSurf = this.builtTrack.sampleSurface(this.bikePos.x, this.bikePos.z + Math.max(0.8, this.forwardSpeed * dt));
        if (surf.onRamp && (!nextSurf.onRamp || !nextSurf.supported) && (surf.y - nextSurf.y > 0.5 || !nextSurf.supported)) {
          this.airborne = true;
          const launchSlope = Math.max(0.26, -surf.slopeAngle);
          this.bikeVel.y = Math.sin(launchSlope) * this.forwardSpeed * 1.14 + 4.2;
          this.airTime = 0;
          this.cumulativeFlipRad = 0;
          this.cumulativeSpinRad = 0;
        } else {
          this.bikePos.y = surf.y;
          this.bikeVel.y = 0;
          if (!this.input.pitchUp) {
            this.pitch = THREE.MathUtils.damp(this.pitch, surf.slopeAngle, 12, dt);
          }
          if (wasAirborne) {
            this.airTime = 0;
          }
        }
      }

      // Hazard Barrier Collisions
      for (const h of this.builtTrack.hazards) {
        if (
          Math.abs(this.bikePos.z - h.z) < h.halfD + 0.85 &&
          Math.abs(this.bikePos.x - h.x) < h.halfW + 0.4 &&
          this.bikePos.y < this.builtTrack.getBaseRoadY(h.z) + h.height
        ) {
          if (this.forwardSpeed > 12) {
            this.triggerCrash('BARRIER COLLISION!');
            return;
          } else {
            this.forwardSpeed = -3;
          }
        }
      }
    }

    // Collect Coins
    for (const c of this.builtTrack.coins) {
      if (c.collected) continue;
      const dx = this.bikePos.x - c.x;
      const dy = this.bikePos.y + 0.8 - c.y;
      const dz = this.bikePos.z - c.z;
      if (dx * dx + dy * dy + dz * dz < 4.8) {
        c.collected = true;
        this.runCoins += 25;
        this.callbacks.onCoinCollected(25);
        soundEngine.playCoin();
      }
    }

    // Update Checkpoints
    for (const cpZ of this.builtTrack.checkpoints) {
      if (this.bikePos.z >= cpZ && cpZ > this.lastCheckpointZ) {
        this.lastCheckpointZ = cpZ;
      }
    }

    // Check Finish Line!
    if (this.bikePos.z >= this.currentTrackSpec.lengthMeters) {
      this.playStatus = 'finished';
      soundEngine.updateEngine(0.15, 0, false, 0, this.currentSurfaceType);
      soundEngine.playStunt();
      this.pushTelemetry(true);
      this.callbacks.onFinish(this.buildTelemetrySnapshot());
      return;
    }

    // Suspension Spring Integration
    const springK = 140;
    const springDamp = 16;
    const springF = -springK * this.suspensionComp - springDamp * this.suspensionVel;
    this.suspensionVel += springF * dt;
    this.suspensionComp = THREE.MathUtils.clamp(this.suspensionComp + this.suspensionVel * dt, -0.14, 0.08);

    // Exhaust Smoke Particles
    if ((this.input.throttle || nitroActive) && Math.random() < (nitroActive ? 0.85 : 0.35)) {
      _vec3B.copy(this.builtBike.exhaustTipWorldLocal).applyEuler(this.builtBike.root.rotation).add(this.bikePos);
      this.spawnParticle(_vec3B.x, _vec3B.y, _vec3B.z, (Math.random() - 0.5) * 0.6, 0.5, -this.forwardSpeed * 0.25, 0.28);
    }

    // Apply Transforms to Bike & Rider
    this.builtBike.root.position.copy(this.bikePos);
    this.builtBike.root.rotation.order = 'YXZ';
    this.builtBike.root.rotation.set(this.pitch, this.yaw + this.spinYawOffset, this.leanRoll);

    // Animate Wheels, Steering & Suspension
    const wheelRadiusAvg = (this.currentBikeSpec.geometry.wheelRadiusFront + this.currentBikeSpec.geometry.wheelRadiusRear) * 0.5;
    this.wheelRotation += (this.forwardSpeed / wheelRadiusAvg) * dt;
    this.builtBike.frontWheelSpin.rotation.x = this.wheelRotation;
    this.builtBike.rearWheelSpin.rotation.x = this.wheelRotation;
    this.builtBike.steeringPivot.rotation.y = this.steerAngle;
    this.builtBike.chassisGroup.position.y = this.suspensionComp;
    this.builtBike.shockSpring.scale.y = 1 + this.suspensionComp * 2.4;

    // Position Rider Seated Properly on the Selected Bike
    const accelBias = this.input.throttle || nitroActive ? 1 : this.input.brake ? -1 : 0;
    this.builtRider.root.position.copy(this.bikePos);
    this.builtRider.root.rotation.order = 'YXZ';
    this.builtRider.root.rotation.set(this.pitch, this.yaw + this.spinYawOffset, this.leanRoll);
    this.builtRider.setPoseRiding(
      this.builtBike,
      THREE.MathUtils.clamp(this.forwardSpeed / maxSpeedMs, 0, 1),
      this.steerAngle * 2.2,
      this.pitchVel,
      this.input.pitchUp && !this.airborne,
      accelBias,
      elapsed
    );

    // Contact Shadow Grounding
    const groundSurf = this.builtTrack.sampleSurface(this.bikePos.x, this.bikePos.z);
    if (groundSurf.supported) {
      const heightAboveGround = Math.max(0, this.bikePos.y - groundSurf.y);
      this.contactShadow.visible = true;
      this.contactShadow.position.set(this.bikePos.x, groundSurf.y + 0.03, this.bikePos.z);
      this.contactShadow.rotation.set(groundSurf.slopeAngle, this.yaw, 0);
      const shScale = Math.max(0.45, 1 - heightAboveGround * 0.07);
      this.contactShadow.scale.set(shScale, 1, shScale);
      (this.contactShadow.material as THREE.MeshBasicMaterial).opacity = Math.max(0.12, 0.58 - heightAboveGround * 0.06);
    } else {
      this.contactShadow.visible = false;
    }

    // Move Directional Key Light Shadow Frustum With Bike
    this.keyLight.position.set(this.bikePos.x + 14, this.bikePos.y + 24, this.bikePos.z + 10);
    this.keyLight.target.position.copy(this.bikePos);

    // Camera Mode: Precision Chase (aligned behind rear tire) vs First-Person Handlebar View
    this.cameraShake = Math.max(0, this.cameraShake - dt * 1.6);
    const speedRatio = THREE.MathUtils.clamp(this.forwardSpeed / maxSpeedMs, 0, 1.2);

    if (this.activeLoop) {
      const loopCenterY = this.builtTrack.getBaseRoadY(this.activeLoop.zCenter) + this.activeLoop.radius;
      _vec3C.set(this.bikePos.x + 15, loopCenterY + 2.5, this.activeLoop.zCenter - 12);
      this.camera.position.lerp(_vec3C, 1 - Math.exp(-5 * dt));
      this.camera.lookAt(this.bikePos.x, this.bikePos.y + 0.8, this.bikePos.z);
    } else if (this.cameraMode === 'first-person') {
      // First-Person Handlebar / Helmet Cam looking directly over front tire & thin stick ahead!
      const eyeY = this.currentBikeSpec.geometry.seatHeight + 0.54;
      _vec3A.set(0, eyeY, 0.24).applyEuler(this.builtBike.root.rotation).add(this.bikePos);
      _vec3B.set(0, eyeY - (isJungleMode ? 0.88 : 0.65), isJungleMode ? 5.2 : 6.2).applyEuler(this.builtBike.root.rotation).add(this.bikePos);
      this.camera.position.copy(_vec3A);
      this.camera.lookAt(_vec3B);
    } else {
      const camBack = isJungleMode
        ? 3.15 + speedRatio * 0.38
        : isPlankMode
        ? 3.55 + speedRatio * 0.5
        : 4.6 + speedRatio * 1.1;
      const camUp = isJungleMode
        ? 1.82 + (this.airborne ? 0.28 : 0)
        : isPlankMode
        ? 1.85 + (this.airborne ? 0.35 : 0)
        : 2.05 + (this.airborne ? 0.55 : 0);
      const targetCamX = this.bikePos.x - Math.sin(this.yaw) * camBack + (Math.random() - 0.5) * this.cameraShake * 0.35;
      const targetCamY = this.bikePos.y + camUp + (Math.random() - 0.5) * this.cameraShake * 0.35;
      const targetCamZ = this.bikePos.z - Math.cos(this.yaw) * camBack;

      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, targetCamX, isPlankMode ? 15 : 10, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, targetCamY, isPlankMode ? 13 : 8, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, targetCamZ, 13, dt);
      this.camera.lookAt(
        this.bikePos.x + Math.sin(this.yaw) * (isJungleMode ? 4.2 : isPlankMode ? 5.0 : 3.5),
        this.bikePos.y + (isJungleMode ? 0.42 : isPlankMode ? 0.72 : 1.05),
        this.bikePos.z + (isJungleMode ? 5.8 : isPlankMode ? 7.5 : 5.5)
      );
    }

    const targetFov = (this.cameraMode === 'first-person' ? 66 : isJungleMode ? 50 : isPlankMode ? 52 : 54) + speedRatio * 14 + (nitroActive ? 6 : 0);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
    this.camera.updateProjectionMatrix();

    // Engine & Surface Rolling Audio Update
    const gearFloat = speedRatio * 5.6;
    const gear = Math.min(6, Math.max(1, Math.floor(gearFloat) + 1));
    const rpmRatio = Math.min(1.05, 0.22 + (gearFloat % 1) * 0.72 + (this.input.throttle ? 0.14 : 0));
    soundEngine.updateEngine(
      rpmRatio,
      this.input.throttle || nitroActive ? 1 : 0.2,
      this.airborne,
      speedRatio,
      this.currentSurfaceType
    );

    if (elapsed - this.lastTelemetryPush > 0.05) {
      this.lastTelemetryPush = elapsed;
      this.pushTelemetry(false, null, gear, rpmRatio);
    }
  }

  private buildTelemetrySnapshot(crashReason: string | null = null, gear = 1, rpmRatio = 0.2): TelemetryState {
    return {
      speedKmh: Math.max(0, Math.round(this.forwardSpeed * 3.6)),
      rpmRatio,
      gear,
      distanceMeters: Math.max(0, Math.round(this.bikePos.z)),
      trackLengthMeters: this.currentTrackSpec.lengthMeters,
      airborne: this.airborne,
      inLoop: !!this.activeLoop,
      wheelie: this.wheelieTime > 0.2,
      surfaceType: this.currentSurfaceType,
      isWetSurface: this.isWetSurface,
      edgeDanger: this.edgeDanger,
      stuntScore: this.stuntScore,
      runCoins: this.runCoins,
      comboMultiplier: this.comboMultiplier,
      latestStunt: this.latestStunt,
      latestStuntPoints: this.latestStuntPoints,
      stuntsCount: this.stuntsCount,
      crashReason,
      nitroRatio: this.nitroFuel,
      elapsedTime: this.elapsedRunTime,
    };
  }

  private pushTelemetry(force: boolean, crashReason: string | null = null, gear = 1, rpmRatio = 0.2): void {
    if (force || this.screen === 'playing') {
      this.callbacks.onTelemetry(this.buildTelemetrySnapshot(crashReason, gear, rpmRatio));
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    soundEngine.stopEngine();
    this.cleanupListeners();

    this.builtBike?.dispose();
    this.builtRider.dispose();
    this.builtTrack?.dispose();
    this.textures.dispose();
    this.envMap.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
