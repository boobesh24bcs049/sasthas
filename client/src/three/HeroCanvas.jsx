import React, { useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';

class CanvasBoundary extends React.Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onUnavailable?.();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function GarmentSample({ progress }) {
  const group = useRef();
  useFrame(({ clock }) => {
    const model = group.current;
    if (!model) return;
    const time = clock.elapsedTime;
    model.rotation.y = time * 0.3 + progress.current * Math.PI;
    model.position.y = Math.sin(time) * 0.08 - progress.current * 0.18;
  });
  return <group ref={group}>
    {/* Replace the studio sample with a Draco-compressed garment when available. */}
    <mesh position={[0, -0.2, 0]}>
      <cylinderGeometry args={[0.48, 0.38, 0.95, 36]} />
      <meshStandardMaterial color="#6B1F2A" roughness={0.62} />
    </mesh>
    {[-1, 1].map((side) => <mesh key={side} position={[side * 0.52, 0.13, 0]} rotation={[0, 0, side * 0.72]}>
      <cylinderGeometry args={[0.27, 0.22, 0.46, 28]} />
      <meshStandardMaterial color="#6B1F2A" roughness={0.65} />
    </mesh>)}
    <mesh position={[0, -0.64, 0]} rotation={[Math.PI / 2, 0, 0]}>
      <torusGeometry args={[0.38, 0.023, 12, 48]} />
      <meshStandardMaterial color="#C9A55C" roughness={0.38} metalness={0.35} />
    </mesh>
  </group>;
}

export default function HeroCanvas({ scrollProgressRef, onUnavailable }) {
  const host = useRef(null);
  const canvas = useRef(null);
  const [visible, setVisible] = useState(true);
  const close = useRef(onUnavailable);
  close.current = onUnavailable;

  useEffect(() => {
    if (!host.current || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.05 });
    observer.observe(host.current);
    return () => observer.disconnect();
  }, []);

  const onLost = () => close.current?.();
  useEffect(() => () => canvas.current?.removeEventListener('webglcontextlost', onLost), []);
  return <div ref={host} className="absolute inset-0 bg-[#e7d5c4]">
    <CanvasBoundary onUnavailable={onUnavailable}>
      <Canvas
        dpr={[1, 1.5]}
        frameloop={visible ? 'always' : 'demand'}
        camera={{ position: [0, 0, 4], fov: 34 }}
        onCreated={({ gl }) => {
          canvas.current = gl.domElement;
          canvas.current.addEventListener('webglcontextlost', onLost, { once: true });
        }}
      >
        <hemisphereLight args={['#fff9ed', '#a48e87', 2]} />
        <directionalLight position={[3, 4, 4]} intensity={2} />
        <GarmentSample progress={scrollProgressRef} />
      </Canvas>
    </CanvasBoundary>
    <span className="absolute left-3 top-3 rounded-full bg-white px-3 py-1.5 text-sm text-charcoal">3D studio sample</span>
  </div>;
}
