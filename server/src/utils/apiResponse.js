export function success(res, { data = null, message = 'OK', status = 200, meta } = {}) {
  const body = { success: true, data, message };
  if (meta) body.meta = meta;
  return res.status(status).json(body);
}

export function failure(res, { message = 'Request failed', status = 500, data = null } = {}) {
  return res.status(status).json({ success: false, data, message });
}
