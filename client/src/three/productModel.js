import { Box3, Sphere } from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import decoderJs from 'three/addons/libs/draco/gltf/draco_wasm_wrapper.js?url';
import decoderWasm from 'three/addons/libs/draco/gltf/draco_decoder.wasm?url';

export function disposeProductModel({ scenes }) {
  const resources = new Set();
  const images = new Set();
  for (const scene of scenes) {
    scene.traverse((object) => {
      if (object.geometry) resources.add(object.geometry);
      if (object.skeleton) resources.add(object.skeleton);
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        if (!material || resources.has(material)) continue;
        resources.add(material);
        for (const value of Object.values(material)) {
          if (value?.isTexture) {
            resources.add(value);
            if (value.image?.close) images.add(value.image);
          }
        }
      }
    });
  }
  for (const resource of resources) resource.dispose();
  for (const image of images) image.close();
}

export async function loadProductModel(url, signal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error('Model download failed');
  const bytes = await response.arrayBuffer();
  signal.throwIfAborted();

  // Each preview owns its decoded scene. Closing during decoding still releases the
  // resulting meshes, textures and decoder worker when the current parse finishes.
  const draco = new DRACOLoader().setDecoderPath({ js: decoderJs, wasm: decoderWasm }).setWorkerLimit(1);
  const loader = new GLTFLoader().setDRACOLoader(draco).setMeshoptDecoder(MeshoptDecoder);
  try {
    const base = new URL('.', response.url).href;
    const { scene, scenes } = await loader.parseAsync(bytes, base);
    const sphere = new Box3().setFromObject(scene).getBoundingSphere(new Sphere());
    if (!Number.isFinite(sphere.radius) || sphere.radius <= 0) {
      disposeProductModel({ scenes });
      throw new Error('Model has no visible geometry');
    }
    return { scene, scenes, offset: sphere.center.negate().toArray(), scale: 1 / sphere.radius };
  } finally {
    draco.dispose();
  }
}
