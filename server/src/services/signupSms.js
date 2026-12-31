export function createSignupSmsSender(env, request = fetch) {
  if (!env.MSG91_AUTH_KEY || !env.MSG91_SIGNUP_TEMPLATE_ID) return undefined;
  return async (phone, code) => {
    const response = await request('https://control.msg91.com/api/v5/flow', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', authkey: env.MSG91_AUTH_KEY },
      body: JSON.stringify({
        template_id: env.MSG91_SIGNUP_TEMPLATE_ID,
        recipients: [{ mobiles: '91' + phone, OTP: code }],
      }),
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    });
    const result = await response.json();
    if (!response.ok || result?.type !== 'success') throw new Error('SMS provider rejected the message');
  };
}
