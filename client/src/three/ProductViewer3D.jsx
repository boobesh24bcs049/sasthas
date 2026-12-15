import { Canvas } from '@react-three/fiber';
import { OrbitControls, useGLTF } from '@react-three/drei';
import { Suspense } from 'react';
function Model({ url }) { const gltf = useGLTF(url); return <primitive object={gltf.scene} />; }
export default function ProductViewer3D({ url, onClose }) { return <div className="fixed inset-0 z-50 grid place-items-center bg-charcoal/70 p-4"><div className="relative h-[70dvh] w-full max-w-xl overflow-hidden rounded-3xl bg-white"><button onClick={onClose} className="absolute right-3 top-3 z-10 rounded-full bg-white px-4">Close</button><Canvas camera={{ position: [0, 0, 3] }}><ambientLight intensity={1.8} /><directionalLight position={[3, 3, 3]} intensity={2} /><Suspense fallback={null}><Model url={url} /></Suspense><OrbitControls enablePan={false} /></Canvas></div></div>; }
