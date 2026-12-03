export const referralDetailsMax = 200;

/** @param {unknown} value */
export function normalizeReferralCode(value) {
  if (typeof value !== 'string') {
    return null;
  }

  const trimmed = value.trim();
  if (!/^[A-Za-z0-9_-]{2,32}$/.test(trimmed)) {
    return null;
  }

  return trimmed.toUpperCase();
}
