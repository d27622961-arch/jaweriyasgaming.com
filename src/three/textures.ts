import * as THREE from 'three';

export interface ProceduralTexturePack {
  knobbyTireMap: THREE.CanvasTexture;
  knobbyTireNormal: THREE.DataTexture;
  slickTireMap: THREE.CanvasTexture;
  carbonMap: THREE.CanvasTexture;
  carbonNormal: THREE.DataTexture;
  asphaltMap: THREE.CanvasTexture;
  asphaltNormal: THREE.DataTexture;
  asphaltRoughness: THREE.CanvasTexture;
  canyonGroundMap: THREE.CanvasTexture;
  canyonNormal: THREE.DataTexture;
  alpineGroundMap: THREE.CanvasTexture;
  woodPlankMap: THREE.CanvasTexture;
  woodPlankNormal: THREE.DataTexture;
  woodPlankRoughness: THREE.CanvasTexture;
  bambooMap: THREE.CanvasTexture;
  bambooNormal: THREE.DataTexture;
  barkMap: THREE.CanvasTexture;
  barkNormal: THREE.DataTexture;
  mossBarkMap: THREE.CanvasTexture;
  mossBarkNormal: THREE.DataTexture;
  ropeMap: THREE.CanvasTexture;
  leafFoliageMap: THREE.CanvasTexture;
  godRayMap: THREE.CanvasTexture;
  rustedSteelMap: THREE.CanvasTexture;
  rustedSteelNormal: THREE.DataTexture;
  rustedSteelRoughness: THREE.CanvasTexture;
  waterNormal: THREE.DataTexture;
  rampStripeMap: THREE.CanvasTexture;
  checkeredMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  garageFloorMap: THREE.CanvasTexture;
  dispose: () => void;
}

function heightCanvasToNormalTexture(
  canvas: HTMLCanvasElement,
  strength = 2.6,
  repeatX = 1,
  repeatY = 1,
  aniso = 4
): THREE.DataTexture {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d')!;
  const src = ctx.getImageData(0, 0, w, h).data;
  const out = new Uint8Array(w * h * 4);

  const sample = (x: number, y: number) => {
    const cx = ((x % w) + w) % w;
    const cy = ((y % h) + h) % h;
    const idx = (cy * w + cx) * 4;
    return (src[idx] * 0.299 + src[idx + 1] * 0.587 + src[idx + 2] * 0.114) / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dX = (sample(x + 1, y) - sample(x - 1, y)) * strength;
      const dY = (sample(x, y + 1) - sample(x, y - 1)) * strength;
      let nx = -dX;
      let ny = -dY;
      let nz = 1.0;
      const len = Math.hypot(nx, ny, nz);
      nx /= len;
      ny /= len;
      nz /= len;

      const idx = (y * w + x) * 4;
      out[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      out[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      out[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      out[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(out, w, h, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = aniso;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTexturePack {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));

  // 1. Knobby Tire Albedo + Normal
  const knobbyCanvas = document.createElement('canvas');
  knobbyCanvas.width = 256;
  knobbyCanvas.height = 256;
  const kCtx = knobbyCanvas.getContext('2d')!;
  kCtx.fillStyle = '#141619';
  kCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    for (let x = 0; x < 256; x += 32) {
      const offset = (y / 32) % 2 === 0 ? 0 : 16;
      kCtx.fillStyle = '#2d3139';
      kCtx.fillRect((x + offset) % 256, y + 4, 20, 22);
      kCtx.fillStyle = '#181a1f';
      kCtx.fillRect((x + offset + 3) % 256, y + 7, 14, 16);
    }
  }
  const knobbyTireMap = new THREE.CanvasTexture(knobbyCanvas);
  knobbyTireMap.colorSpace = THREE.SRGBColorSpace;
  knobbyTireMap.wrapS = THREE.RepeatWrapping;
  knobbyTireMap.wrapT = THREE.RepeatWrapping;
  knobbyTireMap.repeat.set(4, 2);
  knobbyTireMap.anisotropy = aniso;
  const knobbyTireNormal = heightCanvasToNormalTexture(knobbyCanvas, 3.8, 4, 2, aniso);

  // 2. Slick Tire Albedo
  const slickCanvas = document.createElement('canvas');
  slickCanvas.width = 256;
  slickCanvas.height = 256;
  const sCtx = slickCanvas.getContext('2d')!;
  sCtx.fillStyle = '#17191d';
  sCtx.fillRect(0, 0, 256, 256);
  sCtx.strokeStyle = '#0c0d10';
  sCtx.lineWidth = 6;
  for (let y = -64; y < 320; y += 32) {
    sCtx.beginPath();
    sCtx.moveTo(24, y);
    sCtx.lineTo(120, y + 48);
    sCtx.stroke();
    sCtx.beginPath();
    sCtx.moveTo(232, y);
    sCtx.lineTo(136, y + 48);
    sCtx.stroke();
  }
  const slickTireMap = new THREE.CanvasTexture(slickCanvas);
  slickTireMap.colorSpace = THREE.SRGBColorSpace;
  slickTireMap.wrapS = THREE.RepeatWrapping;
  slickTireMap.wrapT = THREE.RepeatWrapping;
  slickTireMap.repeat.set(3, 1);
  slickTireMap.anisotropy = aniso;

  // 3. Carbon Fiber Weave + Normal
  const carbonCanvas = document.createElement('canvas');
  carbonCanvas.width = 128;
  carbonCanvas.height = 128;
  const cCtx = carbonCanvas.getContext('2d')!;
  cCtx.fillStyle = '#14161a';
  cCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 16) {
    for (let x = 0; x < 128; x += 16) {
      cCtx.fillStyle = ((x + y) / 16) % 2 === 0 ? '#2b303a' : '#181b21';
      cCtx.fillRect(x, y, 14, 7);
      cCtx.fillStyle = '#20242c';
      cCtx.fillRect(x + 2, y + 8, 12, 7);
    }
  }
  const carbonMap = new THREE.CanvasTexture(carbonCanvas);
  carbonMap.colorSpace = THREE.SRGBColorSpace;
  carbonMap.wrapS = THREE.RepeatWrapping;
  carbonMap.wrapT = THREE.RepeatWrapping;
  carbonMap.repeat.set(4, 4);
  carbonMap.anisotropy = aniso;
  const carbonNormal = heightCanvasToNormalTexture(carbonCanvas, 2.2, 4, 4, aniso);

  // 4. Wet / Weathered Asphalt Albedo + Normal + Roughness
  const asphaltCanvas = document.createElement('canvas');
  asphaltCanvas.width = 512;
  asphaltCanvas.height = 512;
  const aCtx = asphaltCanvas.getContext('2d')!;
  aCtx.fillStyle = '#262a31';
  aCtx.fillRect(0, 0, 512, 512);
  const aspRoughCanvas = document.createElement('canvas');
  aspRoughCanvas.width = 256;
  aspRoughCanvas.height = 256;
  const arCtx = aspRoughCanvas.getContext('2d')!;
  arCtx.fillStyle = '#c8c8c8';
  arCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 8000; i++) {
    const gx = Math.random() * 512;
    const gy = Math.random() * 512;
    const shade = 28 + Math.floor(Math.random() * 32);
    aCtx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
    aCtx.fillRect(gx, gy, 2, 2);
  }
  // Damp reflective puddle patches in roughness map
  for (let p = 0; p < 8; p++) {
    const px = 40 + Math.random() * 176;
    const py = Math.random() * 256;
    const r = 18 + Math.random() * 26;
    const g = arCtx.createRadialGradient(px, py, 2, px, py, r);
    g.addColorStop(0, '#3a3a3a');
    g.addColorStop(1, 'rgba(200,200,200,0)');
    arCtx.fillStyle = g;
    arCtx.beginPath();
    arCtx.arc(px, py, r, 0, Math.PI * 2);
    arCtx.fill();
  }
  aCtx.fillStyle = '#e2e8f0';
  aCtx.fillRect(24, 0, 12, 512);
  aCtx.fillRect(476, 0, 12, 512);
  aCtx.fillStyle = '#facc15';
  for (let y = 16; y < 512; y += 128) {
    aCtx.fillRect(250, y, 12, 72);
  }
  const asphaltMap = new THREE.CanvasTexture(asphaltCanvas);
  asphaltMap.colorSpace = THREE.SRGBColorSpace;
  asphaltMap.wrapS = THREE.RepeatWrapping;
  asphaltMap.wrapT = THREE.RepeatWrapping;
  asphaltMap.repeat.set(1, 36);
  asphaltMap.anisotropy = aniso;

  const asphaltNormal = heightCanvasToNormalTexture(asphaltCanvas, 2.0, 1, 36, aniso);
  const asphaltRoughness = new THREE.CanvasTexture(aspRoughCanvas);
  asphaltRoughness.wrapS = THREE.RepeatWrapping;
  asphaltRoughness.wrapT = THREE.RepeatWrapping;
  asphaltRoughness.repeat.set(1, 36);
  asphaltRoughness.anisotropy = aniso;

  // 5. Dusty Canyon Rock + Normal
  const canyonCanvas = document.createElement('canvas');
  canyonCanvas.width = 256;
  canyonCanvas.height = 256;
  const cgCtx = canyonCanvas.getContext('2d')!;
  cgCtx.fillStyle = '#a05d3a';
  cgCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 8) {
    cgCtx.fillStyle = y % 16 === 0 ? 'rgba(72,34,18,0.22)' : 'rgba(218,150,104,0.18)';
    cgCtx.fillRect(0, y, 256, 4 + Math.random() * 4);
  }
  for (let i = 0; i < 4200; i++) {
    cgCtx.fillStyle = Math.random() > 0.5 ? '#824628' : '#c27b50';
    cgCtx.fillRect(Math.random() * 256, Math.random() * 256, 3, 2);
  }
  const canyonGroundMap = new THREE.CanvasTexture(canyonCanvas);
  canyonGroundMap.colorSpace = THREE.SRGBColorSpace;
  canyonGroundMap.wrapS = THREE.RepeatWrapping;
  canyonGroundMap.wrapT = THREE.RepeatWrapping;
  canyonGroundMap.repeat.set(45, 180);
  canyonGroundMap.anisotropy = aniso;
  const canyonNormal = heightCanvasToNormalTexture(canyonCanvas, 3.0, 45, 180, aniso);

  // 6. Alpine Grass/Rock Ground
  const alpineCanvas = document.createElement('canvas');
  alpineCanvas.width = 256;
  alpineCanvas.height = 256;
  const agCtx = alpineCanvas.getContext('2d')!;
  agCtx.fillStyle = '#3f5a3c';
  agCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3400; i++) {
    agCtx.fillStyle = Math.random() > 0.5 ? '#2f472e' : '#56704c';
    agCtx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  const alpineGroundMap = new THREE.CanvasTexture(alpineCanvas);
  alpineGroundMap.colorSpace = THREE.SRGBColorSpace;
  alpineGroundMap.wrapS = THREE.RepeatWrapping;
  alpineGroundMap.wrapT = THREE.RepeatWrapping;
  alpineGroundMap.repeat.set(45, 180);
  alpineGroundMap.anisotropy = aniso;

  // 7. Weathered Wood Plank Grain + Splinters + Normal + Roughness
  const woodCanvas = document.createElement('canvas');
  woodCanvas.width = 256;
  woodCanvas.height = 512;
  const wCtx = woodCanvas.getContext('2d')!;
  wCtx.fillStyle = '#785032';
  wCtx.fillRect(0, 0, 256, 512);

  // Longitudinal grain streaks & splinters
  for (let x = 0; x < 256; x += 3) {
    const delta = Math.sin(x * 0.25) * 18 + (Math.random() - 0.5) * 24;
    const r = Math.min(255, Math.max(0, 118 + delta));
    const g = Math.min(255, Math.max(0, 78 + delta * 0.7));
    const b = Math.min(255, Math.max(0, 48 + delta * 0.5));
    wCtx.fillStyle = `rgb(${r|0},${g|0},${b|0})`;
    wCtx.fillRect(x, 0, 3, 512);
  }
  // Plank joints & weathered dark cracks
  for (let y = 0; y < 512; y += 128) {
    wCtx.fillStyle = '#2d1c10';
    wCtx.fillRect(0, y, 256, 4);
    // Iron nail heads
    wCtx.fillStyle = '#2b2f36';
    wCtx.beginPath();
    wCtx.arc(28, y + 18, 5, 0, Math.PI * 2);
    wCtx.arc(228, y + 18, 5, 0, Math.PI * 2);
    wCtx.fill();
  }
  // Wood knots
  for (let k = 0; k < 5; k++) {
    const kx = 40 + Math.random() * 176;
    const ky = 40 + Math.random() * 430;
    wCtx.strokeStyle = '#3d2514';
    wCtx.lineWidth = 3;
    wCtx.beginPath();
    wCtx.ellipse(kx, ky, 9, 24, 0, 0, Math.PI * 2);
    wCtx.stroke();
  }
  const woodPlankMap = new THREE.CanvasTexture(woodCanvas);
  woodPlankMap.colorSpace = THREE.SRGBColorSpace;
  woodPlankMap.wrapS = THREE.RepeatWrapping;
  woodPlankMap.wrapT = THREE.RepeatWrapping;
  woodPlankMap.repeat.set(1, 3);
  woodPlankMap.anisotropy = aniso;

  const woodPlankNormal = heightCanvasToNormalTexture(woodCanvas, 3.4, 1, 3, aniso);

  const woodRoughCanvas = document.createElement('canvas');
  woodRoughCanvas.width = 256;
  woodRoughCanvas.height = 512;
  const wrCtx = woodRoughCanvas.getContext('2d')!;
  wrCtx.drawImage(woodCanvas, 0, 0);
  wrCtx.globalCompositeOperation = 'source-atop';
  wrCtx.fillStyle = 'rgba(215,215,215,0.65)';
  wrCtx.fillRect(0, 0, 256, 512);
  const woodPlankRoughness = new THREE.CanvasTexture(woodRoughCanvas);
  woodPlankRoughness.wrapS = THREE.RepeatWrapping;
  woodPlankRoughness.wrapT = THREE.RepeatWrapping;
  woodPlankRoughness.repeat.set(1, 3);
  woodPlankRoughness.anisotropy = aniso;

  // 8. Cylindrical Bamboo / Timber Stick Texture + Normal
  const bambooCanvas = document.createElement('canvas');
  bambooCanvas.width = 256;
  bambooCanvas.height = 256;
  const bCtx = bambooCanvas.getContext('2d')!;
  bCtx.fillStyle = '#8b7b3a';
  bCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 4) {
    const shade = (Math.random() - 0.5) * 26;
    bCtx.fillStyle = `rgb(${(134 + shade)|0},${(120 + shade)|0},${(56 + shade * 0.5)|0})`;
    bCtx.fillRect(x, 0, 3, 256);
  }
  // Bamboo internode rings
  for (let y = 32; y < 256; y += 64) {
    bCtx.fillStyle = '#4f461d';
    bCtx.fillRect(0, y, 256, 6);
    bCtx.fillStyle = '#b4a356';
    bCtx.fillRect(0, y + 6, 256, 4);
  }
  const bambooMap = new THREE.CanvasTexture(bambooCanvas);
  bambooMap.colorSpace = THREE.SRGBColorSpace;
  bambooMap.wrapS = THREE.RepeatWrapping;
  bambooMap.wrapT = THREE.RepeatWrapping;
  bambooMap.repeat.set(1, 4);
  bambooMap.anisotropy = aniso;
  const bambooNormal = heightCanvasToNormalTexture(bambooCanvas, 3.2, 1, 4, aniso);

  // 9. Rusted Weathered Steel I-Beam + Normal + Roughness
  const steelCanvas = document.createElement('canvas');
  steelCanvas.width = 256;
  steelCanvas.height = 256;
  const stCtx = steelCanvas.getContext('2d')!;
  stCtx.fillStyle = '#474e57';
  stCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const rx = Math.random() * 256;
    const ry = Math.random() * 256;
    stCtx.fillStyle = Math.random() < 0.38 ? 'rgba(138,62,24,0.5)' : 'rgba(90,98,108,0.4)';
    stCtx.fillRect(rx, ry, 4 + Math.random() * 5, 3);
  }
  // Rivets along steel flange
  stCtx.fillStyle = '#272b30';
  for (let y = 16; y < 256; y += 32) {
    stCtx.beginPath();
    stCtx.arc(20, y, 4, 0, Math.PI * 2);
    stCtx.arc(236, y, 4, 0, Math.PI * 2);
    stCtx.fill();
  }
  const rustedSteelMap = new THREE.CanvasTexture(steelCanvas);
  rustedSteelMap.colorSpace = THREE.SRGBColorSpace;
  rustedSteelMap.wrapS = THREE.RepeatWrapping;
  rustedSteelMap.wrapT = THREE.RepeatWrapping;
  rustedSteelMap.repeat.set(1, 5);
  rustedSteelMap.anisotropy = aniso;
  const rustedSteelNormal = heightCanvasToNormalTexture(steelCanvas, 2.8, 1, 5, aniso);

  const steelRoughCanvas = document.createElement('canvas');
  steelRoughCanvas.width = 256;
  steelRoughCanvas.height = 256;
  const srCtx = steelRoughCanvas.getContext('2d')!;
  srCtx.fillStyle = '#686868';
  srCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1200; i++) {
    srCtx.fillStyle = Math.random() > 0.5 ? '#c8c8c8' : '#404040';
    srCtx.fillRect(Math.random() * 256, Math.random() * 256, 5, 5);
  }
  const rustedSteelRoughness = new THREE.CanvasTexture(steelRoughCanvas);
  rustedSteelRoughness.wrapS = THREE.RepeatWrapping;
  rustedSteelRoughness.wrapT = THREE.RepeatWrapping;
  rustedSteelRoughness.repeat.set(1, 5);
  rustedSteelRoughness.anisotropy = aniso;

  // 10. Water Ripple Normal
  const waterCanvas = document.createElement('canvas');
  waterCanvas.width = 256;
  waterCanvas.height = 256;
  const wtCtx = waterCanvas.getContext('2d')!;
  wtCtx.fillStyle = '#808080';
  wtCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 140; i++) {
    const wx = Math.random() * 256;
    const wy = Math.random() * 256;
    const r = 10 + Math.random() * 22;
    const grad = wtCtx.createRadialGradient(wx, wy, 1, wx, wy, r);
    grad.addColorStop(0, '#c0c0c0');
    grad.addColorStop(1, 'rgba(128,128,128,0)');
    wtCtx.fillStyle = grad;
    wtCtx.beginPath();
    wtCtx.arc(wx, wy, r, 0, Math.PI * 2);
    wtCtx.fill();
  }
  const waterNormal = heightCanvasToNormalTexture(waterCanvas, 2.2, 24, 80, aniso);

  // 11. Ramp Hazard Chevron Texture
  const rampCanvas = document.createElement('canvas');
  rampCanvas.width = 256;
  rampCanvas.height = 256;
  const rCtx = rampCanvas.getContext('2d')!;
  rCtx.fillStyle = '#20242c';
  rCtx.fillRect(0, 0, 256, 256);
  rCtx.fillStyle = '#f59e0b';
  for (let y = 0; y < 256; y += 64) {
    rCtx.beginPath();
    rCtx.moveTo(0, y + 48);
    rCtx.lineTo(128, y + 8);
    rCtx.lineTo(256, y + 48);
    rCtx.lineTo(256, y + 64);
    rCtx.lineTo(128, y + 24);
    rCtx.lineTo(0, y + 64);
    rCtx.closePath();
    rCtx.fill();
  }
  const rampStripeMap = new THREE.CanvasTexture(rampCanvas);
  rampStripeMap.colorSpace = THREE.SRGBColorSpace;
  rampStripeMap.wrapS = THREE.RepeatWrapping;
  rampStripeMap.wrapT = THREE.RepeatWrapping;
  rampStripeMap.repeat.set(1, 2);
  rampStripeMap.anisotropy = aniso;

  // 12. Checkered Finish Banner
  const chkCanvas = document.createElement('canvas');
  chkCanvas.width = 256;
  chkCanvas.height = 64;
  const chCtx = chkCanvas.getContext('2d')!;
  for (let y = 0; y < 64; y += 16) {
    for (let x = 0; x < 256; x += 16) {
      chCtx.fillStyle = ((x + y) / 16) % 2 === 0 ? '#ffffff' : '#111827';
      chCtx.fillRect(x, y, 16, 16);
    }
  }
  const checkeredMap = new THREE.CanvasTexture(chkCanvas);
  checkeredMap.colorSpace = THREE.SRGBColorSpace;
  checkeredMap.anisotropy = aniso;

  // 13. Soft Radial Contact Shadow
  const shCanvas = document.createElement('canvas');
  shCanvas.width = 256;
  shCanvas.height = 256;
  const shCtx = shCanvas.getContext('2d')!;
  const grad = shCtx.createRadialGradient(128, 128, 14, 128, 128, 122);
  grad.addColorStop(0, 'rgba(0,0,0,0.72)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.32)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  shCtx.fillStyle = grad;
  shCtx.fillRect(0, 0, 256, 256);
  const contactShadowMap = new THREE.CanvasTexture(shCanvas);

  // 14. Garage Concrete Showroom Floor
  const gfCanvas = document.createElement('canvas');
  gfCanvas.width = 512;
  gfCanvas.height = 512;
  const gfCtx = gfCanvas.getContext('2d')!;
  gfCtx.fillStyle = '#1b1f27';
  gfCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4500; i++) {
    const shade = 22 + Math.floor(Math.random() * 14);
    gfCtx.fillStyle = `rgb(${shade},${shade + 2},${shade + 6})`;
    gfCtx.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
  }
  gfCtx.strokeStyle = 'rgba(255,255,255,0.04)';
  gfCtx.lineWidth = 2;
  gfCtx.strokeRect(1, 1, 510, 510);
  gfCtx.beginPath();
  gfCtx.moveTo(256, 0);
  gfCtx.lineTo(256, 512);
  gfCtx.moveTo(0, 256);
  gfCtx.lineTo(512, 256);
  gfCtx.stroke();
  const garageFloorMap = new THREE.CanvasTexture(gfCanvas);
  garageFloorMap.colorSpace = THREE.SRGBColorSpace;
  garageFloorMap.wrapS = THREE.RepeatWrapping;
  garageFloorMap.wrapT = THREE.RepeatWrapping;
  garageFloorMap.repeat.set(10, 10);
  garageFloorMap.anisotropy = aniso;

  // 15. Raw Tree Bark + Peeling Strips + Normal
  const barkCanvas = document.createElement('canvas');
  barkCanvas.width = 256;
  barkCanvas.height = 512;
  const bkCtx = barkCanvas.getContext('2d')!;
  bkCtx.fillStyle = '#4c3523';
  bkCtx.fillRect(0, 0, 256, 512);
  for (let x = 0; x < 256; x += 2) {
    const ridge = Math.sin(x * 0.31) * 18 + (Math.random() - 0.5) * 28;
    const r = Math.min(255, Math.max(18, 74 + ridge));
    const g = Math.min(255, Math.max(14, 52 + ridge * 0.72));
    const b = Math.min(255, Math.max(10, 34 + ridge * 0.5));
    bkCtx.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`;
    bkCtx.fillRect(x, 0, 2, 512);
  }
  // Peeling bark flakes & dark knots
  for (let i = 0; i < 42; i++) {
    const fx = Math.random() * 240;
    const fy = Math.random() * 480;
    bkCtx.fillStyle = i % 3 === 0 ? 'rgba(32,20,12,0.7)' : 'rgba(116,85,58,0.45)';
    bkCtx.fillRect(fx, fy, 4 + Math.random() * 10, 14 + Math.random() * 34);
  }
  for (let k = 0; k < 7; k++) {
    const kx = 28 + Math.random() * 200;
    const ky = 28 + Math.random() * 450;
    bkCtx.strokeStyle = '#26170d';
    bkCtx.lineWidth = 4;
    bkCtx.beginPath();
    bkCtx.ellipse(kx, ky, 10, 24, 0.12, 0, Math.PI * 2);
    bkCtx.stroke();
  }
  const barkMap = new THREE.CanvasTexture(barkCanvas);
  barkMap.colorSpace = THREE.SRGBColorSpace;
  barkMap.wrapS = THREE.RepeatWrapping;
  barkMap.wrapT = THREE.RepeatWrapping;
  barkMap.repeat.set(2, 6);
  barkMap.anisotropy = aniso;
  const barkNormal = heightCanvasToNormalTexture(barkCanvas, 4.2, 2, 6, aniso);

  // 16. Moss-Dappled Wet Branch Bark + Normal
  const mossCanvas = document.createElement('canvas');
  mossCanvas.width = 256;
  mossCanvas.height = 512;
  const msCtx = mossCanvas.getContext('2d')!;
  msCtx.drawImage(barkCanvas, 0, 0);
  for (let m = 0; m < 65; m++) {
    const mx = Math.random() * 256;
    const my = Math.random() * 512;
    const mr = 10 + Math.random() * 26;
    const grad = msCtx.createRadialGradient(mx, my, 2, mx, my, mr);
    grad.addColorStop(0, m % 2 === 0 ? 'rgba(68, 118, 42, 0.88)' : 'rgba(46, 94, 38, 0.82)');
    grad.addColorStop(1, 'rgba(54, 96, 36, 0)');
    msCtx.fillStyle = grad;
    msCtx.beginPath();
    msCtx.arc(mx, my, mr, 0, Math.PI * 2);
    msCtx.fill();
  }
  const mossBarkMap = new THREE.CanvasTexture(mossCanvas);
  mossBarkMap.colorSpace = THREE.SRGBColorSpace;
  mossBarkMap.wrapS = THREE.RepeatWrapping;
  mossBarkMap.wrapT = THREE.RepeatWrapping;
  mossBarkMap.repeat.set(2, 6);
  mossBarkMap.anisotropy = aniso;
  const mossBarkNormal = heightCanvasToNormalTexture(mossCanvas, 3.8, 2, 6, aniso);

  // 17. Braided Hemp / Vine Rope Texture
  const ropeCanvas = document.createElement('canvas');
  ropeCanvas.width = 128;
  ropeCanvas.height = 128;
  const rpCtx = ropeCanvas.getContext('2d')!;
  rpCtx.fillStyle = '#8d7248';
  rpCtx.fillRect(0, 0, 128, 128);
  rpCtx.strokeStyle = '#5c4627';
  rpCtx.lineWidth = 4;
  for (let y = -128; y < 256; y += 16) {
    rpCtx.beginPath();
    rpCtx.moveTo(0, y);
    rpCtx.lineTo(128, y + 64);
    rpCtx.stroke();
  }
  const ropeMap = new THREE.CanvasTexture(ropeCanvas);
  ropeMap.colorSpace = THREE.SRGBColorSpace;
  ropeMap.wrapS = THREE.RepeatWrapping;
  ropeMap.wrapT = THREE.RepeatWrapping;
  ropeMap.repeat.set(2, 6);
  ropeMap.anisotropy = aniso;

  // 18. Tropical Fern / Canopy Leaf Cutout Texture
  const leafCanvas = document.createElement('canvas');
  leafCanvas.width = 256;
  leafCanvas.height = 256;
  const lfCtx = leafCanvas.getContext('2d')!;
  lfCtx.clearRect(0, 0, 256, 256);
  // Central stem
  lfCtx.strokeStyle = '#3f6a28';
  lfCtx.lineWidth = 5;
  lfCtx.beginPath();
  lfCtx.moveTo(128, 248);
  lfCtx.quadraticCurveTo(126, 128, 128, 14);
  lfCtx.stroke();
  // Pinnate fern fronds radiating left & right
  for (let i = 0; i < 16; i++) {
    const t = i / 15;
    const cy = 232 - t * 204;
    const len = Math.sin(Math.pow(1 - t, 0.68) * Math.PI * 0.85) * 98 + 14;
    for (const side of [-1, 1]) {
      lfCtx.save();
      lfCtx.translate(128, cy);
      lfCtx.rotate(side * (0.48 + t * 0.25));
      const grad = lfCtx.createLinearGradient(0, 0, side * len, 0);
      grad.addColorStop(0, '#2a561c');
      grad.addColorStop(0.65, '#46822b');
      grad.addColorStop(1, '#68a63c');
      lfCtx.fillStyle = grad;
      lfCtx.beginPath();
      lfCtx.ellipse(side * len * 0.5, 0, len * 0.5, 7 + (1 - t) * 4, 0, 0, Math.PI * 2);
      lfCtx.fill();
      lfCtx.restore();
    }
  }
  const leafFoliageMap = new THREE.CanvasTexture(leafCanvas);
  leafFoliageMap.colorSpace = THREE.SRGBColorSpace;
  leafFoliageMap.anisotropy = aniso;

  // 19. Volumetric Canopy Sunbeam / God-Ray Gradient
  const rayCanvas = document.createElement('canvas');
  rayCanvas.width = 128;
  rayCanvas.height = 256;
  const grCtx = rayCanvas.getContext('2d')!;
  const rayGrad = grCtx.createLinearGradient(0, 0, 0, 256);
  rayGrad.addColorStop(0, 'rgba(255, 244, 198, 0.28)');
  rayGrad.addColorStop(0.55, 'rgba(240, 232, 178, 0.11)');
  rayGrad.addColorStop(1, 'rgba(220, 224, 170, 0.0)');
  grCtx.fillStyle = rayGrad;
  grCtx.fillRect(0, 0, 128, 256);
  // Soft horizontal fade so edges vanish smoothly
  grCtx.globalCompositeOperation = 'destination-in';
  const sideMask = grCtx.createLinearGradient(0, 0, 128, 0);
  sideMask.addColorStop(0, 'rgba(0,0,0,0)');
  sideMask.addColorStop(0.5, 'rgba(0,0,0,1)');
  sideMask.addColorStop(1, 'rgba(0,0,0,0)');
  grCtx.fillStyle = sideMask;
  grCtx.fillRect(0, 0, 128, 256);
  const godRayMap = new THREE.CanvasTexture(rayCanvas);
  godRayMap.colorSpace = THREE.SRGBColorSpace;

  const allTextures: THREE.Texture[] = [
    knobbyTireMap,
    knobbyTireNormal,
    slickTireMap,
    carbonMap,
    carbonNormal,
    asphaltMap,
    asphaltNormal,
    asphaltRoughness,
    canyonGroundMap,
    canyonNormal,
    alpineGroundMap,
    woodPlankMap,
    woodPlankNormal,
    woodPlankRoughness,
    bambooMap,
    bambooNormal,
    barkMap,
    barkNormal,
    mossBarkMap,
    mossBarkNormal,
    ropeMap,
    leafFoliageMap,
    godRayMap,
    rustedSteelMap,
    rustedSteelNormal,
    rustedSteelRoughness,
    waterNormal,
    rampStripeMap,
    checkeredMap,
    contactShadowMap,
    garageFloorMap,
  ];

  return {
    knobbyTireMap,
    knobbyTireNormal,
    slickTireMap,
    carbonMap,
    carbonNormal,
    asphaltMap,
    asphaltNormal,
    asphaltRoughness,
    canyonGroundMap,
    canyonNormal,
    alpineGroundMap,
    woodPlankMap,
    woodPlankNormal,
    woodPlankRoughness,
    bambooMap,
    bambooNormal,
    barkMap,
    barkNormal,
    mossBarkMap,
    mossBarkNormal,
    ropeMap,
    leafFoliageMap,
    godRayMap,
    rustedSteelMap,
    rustedSteelNormal,
    rustedSteelRoughness,
    waterNormal,
    rampStripeMap,
    checkeredMap,
    contactShadowMap,
    garageFloorMap,
    dispose: () => {
      allTextures.forEach((t) => t.dispose());
    },
  };
}
