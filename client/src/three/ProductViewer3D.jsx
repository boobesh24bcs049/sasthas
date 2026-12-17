import { Canvas, useThree } from '@react-three/fiber';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CanvasContextLoss } from './CanvasContextLoss';
import { loadProductModel, disposeProductModel } from './productModel';

function CameraControls({ controls }) {
  const { camera, gl, invalidate } = useThree();
  useLayoutEffect(() => {
    const orbit = new OrbitControls(camera, gl.domElement);
    orbit.enablePan = false;
    orbit.minDistance = 1.6;
    orbit.maxDistance = 5;
    const renderOnChange = () => invalidate();
    orbit.addEventListener('change', renderOnChange);
    controls.current = orbit;
    return () => {
      controls.current = null;
      orbit.removeEventListener('change', renderOnChange);
      orbit.dispose();
    };
  }, [camera, controls, gl, invalidate]);
  return null;
}

export default function ProductViewer3D({ url, onUnavailable }) {
  const [model, setModel] = useState(null);
  const controls = useRef(null);
  const hintId = useId();
  useEffect(() => {
    const request = new AbortController();
    let loaded;
    loadProductModel(url, request.signal).then((result) => {
      if (request.signal.aborted) {
        disposeProductModel(result);
      } else {
        loaded = result;
        setModel(result);
      }
    }).catch(() => { if (!request.signal.aborted) onUnavailable(); });
    return () => {
      request.abort();
      if (loaded) disposeProductModel(loaded);
    };
  }, [url, onUnavailable]);

  if (!model) return <p role="status" className="py-8">Loading 3D model…</p>;

  function rotate(event) {
    const orbit = controls.current;
    if (!orbit) return;
    const angle = Math.PI / 12;
    switch (event.key) {
      case 'ArrowLeft': orbit.rotateLeft(angle); break;
      case 'ArrowRight': orbit.rotateLeft(-angle); break;
      case 'ArrowUp': orbit.rotateUp(angle); break;
      case 'ArrowDown': orbit.rotateUp(-angle); break;
      default: return;
    }
    event.preventDefault();
  }

  return <>
    <div tabIndex={0} role="group" aria-label="Interactive 3D model" aria-describedby={hintId} onKeyDown={rotate}
      className="aspect-square max-h-[52dvh] w-full overflow-hidden rounded-xl bg-gradient-to-b from-sky to-white focus-visible:outline-maroon">
      <Canvas dpr={[1, 1.5]} frameloop="demand" camera={{ position: [0, 0, 3.3], fov: 42, near: 0.05, far: 20 }}>
        <CanvasContextLoss onUnavailable={onUnavailable} />
        <hemisphereLight intensity={1.9} color="white" groundColor="#dfc9b2" />
        <directionalLight position={[3, 4, 4]} intensity={2.5} />
        <directionalLight position={[-3, 1, -2]} intensity={1.2} />
        <group scale={model.scale}>
          <group position={model.offset}><primitive object={model.scene} /></group>
        </group>
        <CameraControls controls={controls} />
      </Canvas>
    </div>
    <p id={hintId} className="mt-3">Drag or use the arrow keys to rotate. Pinch or scroll to zoom.</p>
  </>;
}
