import { useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { MathUtils } from 'three';
import { CanvasBoundary } from './CanvasBoundary';
import { CanvasContextLoss } from './CanvasContextLoss';
import { GarmentSample } from './GarmentSample';

function Studio({ progress, onReady }) {
  const dress = useRef(null);
  const keyLight = useRef(null);
  const firstFrame = useRef(null);
  useEffect(() => () => {
    cancelAnimationFrame(firstFrame.current);
    firstFrame.current = null;
  }, []);

  useFrame(({ camera, clock }) => {
    const t = progress.current;
    const turn = MathUtils.smoothstep(t, 0.27, 0.73);
    const settle = MathUtils.smoothstep(t, 0.73, 1);
    const time = clock.elapsedTime;
    dress.current.rotation.y = -0.24 + 0.32 * t + turn * Math.PI * 1.32 + 0.12 * Math.sin(time * 0.42);
    dress.current.position.y = 0.075 + Math.sin(time * 0.95) * 0.025 - settle * 0.09;
    dress.current.rotation.z = 0.022 * Math.sin(time * 0.6);
    camera.position.z = 3.94 - 0.18 * turn + 0.32 * settle;
    keyLight.current.intensity = 2.15 + 0.25 * turn;
    if (firstFrame.current === null) firstFrame.current = requestAnimationFrame(onReady);
  });

  return <>
    <hemisphereLight args={['#fff5e9', '#c2a3ab', 1.55]} />
    <directionalLight ref={keyLight} position={[-2, 4, 4]} intensity={2.15} />
    <directionalLight position={[3, 1.5, -2]} color="#ffdab4" intensity={1.6} />
    <group ref={dress}><GarmentSample /></group>
  </>;
}

export default function HeroCanvas({ scrollProgressRef, onReady, onUnavailable }) {
  const host = useRef(null);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    if (!window.IntersectionObserver) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(host.current);
    return () => observer.disconnect();
  }, []);

  return <div ref={host} aria-hidden="true" className="pointer-events-none absolute inset-0"
    style={{ background: 'radial-gradient(ellipse at 49% 91%, #bba69a88, transparent 18%), radial-gradient(ellipse at 36% 24%, #fbecdc, transparent 62%), linear-gradient(140deg, #f2c9b8, #dce8f0)' }}>
    <CanvasBoundary onUnavailable={onUnavailable}>
      <Canvas dpr={[1, 1.5]} frameloop={visible ? 'always' : 'demand'}
        camera={{ position: [0, 0, 3.94], fov: 34, near: 0.1, far: 12 }}
        gl={{ alpha: true, antialias: true, powerPreference: 'low-power' }}>
        <CanvasContextLoss onUnavailable={onUnavailable} />
        <Studio progress={scrollProgressRef} onReady={onReady} />
      </Canvas>
    </CanvasBoundary>
  </div>;
}
