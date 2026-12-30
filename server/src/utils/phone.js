export function normalizePhone(value) {
  let digits = String(value || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  return digits;
}

export function phoneMatchPattern(value) {
  const digits = normalizePhone(value);
  const number = digits.split('').join('[\\s().-]*');
  // Only a ten-digit local number can also be stored with India's +91 prefix.
  const prefix = digits.length === 10 ? '(?:91[\\s().-]*)?' : '';
  return new RegExp(`^\\s*\\+?${prefix}${number}\\s*$`);
}
