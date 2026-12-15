export function normalizePhone(value) {
  let digits = String(value || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  return digits;
}

export function phoneMatchPattern(value) {
  const digits = normalizePhone(value);
  const number = digits.split('').join('[\\s().-]*');
  return new RegExp(`^\\s*(?:\\+?91[\\s().-]*)?${number}\\s*$`);
}
