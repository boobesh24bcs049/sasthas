import { useEffect, useState } from 'react';

let webglAvailable;

function canRenderScene() {
  if (navigator.hardwareConcurrency <= 2 || navigator.deviceMemory <= 2) return false;
  if (webglAvailable !== undefined) return webglAvailable;
  try {
    const context = document.createElement('canvas').getContext('webgl2');
    webglAvailable = Boolean(context);
    context?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    webglAvailable = false;
  }
  return webglAvailable;
}

export function useWebGLSupport(enabled = true) {
  const [supported, setSupported] = useState(false);
  useEffect(() => {
    if (enabled) setSupported(canRenderScene());
  }, [enabled]);
  return enabled && supported;
}
