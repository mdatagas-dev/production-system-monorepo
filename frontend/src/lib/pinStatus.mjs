// PIN dates are stored as UTC date keys; validity follows the current WIB day.
export function pinStatus(value, now = Date.now()) {
  if (!value) return 'unknown';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'unknown';
  const pinDate = date.toISOString().slice(0, 10);
  const today = new Date(new Date(now).getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
  return pinDate < today ? 'expired' : pinDate > today ? 'scheduled' : 'active';
}
