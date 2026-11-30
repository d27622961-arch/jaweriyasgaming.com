import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MTLLoader } from 'three/addons/loaders/MTLLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';

export interface LoadedCustomRider {
  object: THREE.Group;
  label: string;
}

function normalizeRiderModel(raw: THREE.Object3D, targetHeight = 1.66): THREE.Group {
  const wrapper = new THREE.Group();
  wrapper.add(raw);

  raw.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(raw);
  if (!box.isEmpty()) {
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.y, size.x * 0.5, size.z * 0.5, 0.001);
    const scale = targetHeight / maxDim;
    raw.scale.multiplyScalar(scale);

    raw.updateMatrixWorld(true);
    const scaledBox = new THREE.Box3().setFromObject(raw);
    const scaledCenter = new THREE.Vector3();
    scaledBox.getCenter(scaledCenter);

    // Center horizontally on X/Z and place feet exactly at y = 0
    raw.position.x -= scaledCenter.x;
    raw.position.z -= scaledCenter.z;
    raw.position.y -= scaledBox.min.y;
  }

  wrapper.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const m = child as THREE.Mesh;
      m.castShadow = true;
      m.receiveShadow = true;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      mats.forEach((mat) => {
        if (mat && 'side' in mat) {
          (mat as THREE.Material).side = THREE.DoubleSide;
        }
      });
    }
  });

  return wrapper;
}

export function disposeCustomRiderObject(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      mesh.geometry?.dispose();
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        if (!m) return;
        const std = m as THREE.MeshStandardMaterial;
        std.map?.dispose();
        std.normalMap?.dispose();
        std.roughnessMap?.dispose();
        std.metalnessMap?.dispose();
        std.emissiveMap?.dispose();
        m.dispose();
      });
    }
  });
}

async function fetchValidTextAsset(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const ct = res.headers.get('content-type') ?? '';
    if (ct.includes('text/html')) return null;
    const text = await res.text();
    const head = text.slice(0, 120).trim().toLowerCase();
    if (head.startsWith('<!doctype') || head.startsWith('<html')) {
      return null;
    }
    return text;
  } catch {
    return null;
  }
}

export async function tryLoadBundledGirlModel(): Promise<LoadedCustomRider | null> {
  const objText = await fetchValidTextAsset('/models/girl-blind.obj');
  if (!objText) return null;

  const manager = new THREE.LoadingManager();
  const objLoader = new OBJLoader(manager);

  const mtlText = await fetchValidTextAsset('/models/girl-blind.mtl');
  if (mtlText) {
    try {
      const mtlLoader = new MTLLoader(manager);
      mtlLoader.setResourcePath('/models/');
      const materials = mtlLoader.parse(mtlText, '/models/');
      materials.preload();
      objLoader.setMaterials(materials);
    } catch {
      // fallback to default stylized material if mtl fails
    }
  }

  const parsed = objLoader.parse(objText);
  return {
    object: normalizeRiderModel(parsed),
    label: 'girl-blind.obj',
  };
}

export async function loadCustomRiderFromFiles(fileList: FileList | File[]): Promise<LoadedCustomRider> {
  const files = Array.from(fileList);
  if (files.length === 0) {
    throw new Error('No files provided');
  }

  const urlMap = new Map<string, string>();
  const createdUrls: string[] = [];

  for (const file of files) {
    const url = URL.createObjectURL(file);
    createdUrls.push(url);
    urlMap.set(file.name.toLowerCase(), url);
  }

  const cleanupUrls = () => {
    createdUrls.forEach((u) => URL.revokeObjectURL(u));
  };

  try {
    const glbFile = files.find((f) => /\.(glb|gltf)$/i.test(f.name));
    const objFile = files.find((f) => /\.obj$/i.test(f.name));
    const mtlFile = files.find((f) => /\.mtl$/i.test(f.name));

    const manager = new THREE.LoadingManager();
    manager.setURLModifier((requestedUrl) => {
      const base = requestedUrl.split(/[\\/]/).pop()?.split('?')[0]?.toLowerCase() ?? '';
      return urlMap.get(base) ?? requestedUrl;
    });

    if (glbFile) {
      const loader = new GLTFLoader(manager);
      const gltfUrl = urlMap.get(glbFile.name.toLowerCase())!;
      const gltf = await loader.loadAsync(gltfUrl);
      return {
        object: normalizeRiderModel(gltf.scene),
        label: glbFile.name,
      };
    }

    if (objFile) {
      const objLoader = new OBJLoader(manager);
      if (mtlFile) {
        const mtlText = await mtlFile.text();
        const mtlLoader = new MTLLoader(manager);
        const materials = mtlLoader.parse(mtlText, '');
        materials.preload();
        objLoader.setMaterials(materials);
      }
      const objText = await objFile.text();
      const parsed = objLoader.parse(objText);

      // Apply fallback stylized dark-outfit / skin tone material if no MTL was provided
      if (!mtlFile) {
        parsed.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            (child as THREE.Mesh).material = new THREE.MeshStandardMaterial({
              color: 0x262932,
              roughness: 0.65,
              metalness: 0.08,
            });
          }
        });
      }

      return {
        object: normalizeRiderModel(parsed),
        label: objFile.name,
      };
    }

    throw new Error('Please upload a .obj, .glb, or .gltf 3D model file.');
  } finally {
    // Allow textures a brief tick to decode before revoking Blob URLs
    setTimeout(cleanupUrls, 1500);
  }
}
