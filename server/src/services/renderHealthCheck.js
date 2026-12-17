const intervalMs = 10 * 60 * 1000;

export function startRenderHealthCheck(env, platform = process.env) {
  if (!env.DEMO_MODE || env.NODE_ENV !== 'production' || platform.RENDER !== 'true' || platform.IS_PULL_REQUEST === 'true') {
    return undefined;
  }
  if (!URL.canParse(platform.RENDER_EXTERNAL_URL)) return undefined;
  const url = new URL('/api/health', platform.RENDER_EXTERNAL_URL);
  if (url.protocol !== 'https:' || !url.hostname.endsWith('.onrender.com') || url.username || url.password) {
    return undefined;
  }

  const timer = setInterval(async () => {
    try {
      const response = await fetch(url, {
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.timeout(15_000),
      });
      if (!response.ok) {
        await response.body?.cancel();
        console.warn(`Render demo health check returned HTTP ${response.status}`);
        return;
      }
      const result = await response.json();
      if (!result?.success || result.data?.status !== 'ok') console.warn('Render demo health check received an unexpected response');
    } catch {
      console.warn('Render demo health check failed');
    }
  }, intervalMs);
  return timer.unref();
}
