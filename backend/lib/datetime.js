const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

const toJakartaTimestamp = (value) => {
  if (!(value instanceof Date) || Number.isNaN(value.getTime())) return value;

  return new Date(value.getTime() + WIB_OFFSET_MS)
    .toISOString()
    .slice(0, 19)
    .replace("T", " ");
};

const formatStoredJakartaTimestamp = (value) => {
  if (!(value instanceof Date) || Number.isNaN(value.getTime())) return value;

  // Prisma represents a PostgreSQL TIMESTAMP (without timezone) as UTC. The
  // stored clock value is already Jakarta time, so adding WIB here shifts it.
  return value.toISOString().slice(0, 19).replace("T", " ");
};

const wibDate = (value = new Date()) => {
  const date = value instanceof Date ? value : new Date(value);
  return new Date(date.getTime() + WIB_OFFSET_MS).toISOString().slice(0, 10);
};

// Prisma/pg returns timestamp values as Date objects. Convert them to the
// factory timezone before sending them to the browser.
const serializeWibTimestamps = (value, key) => {
  if (key === "timestamps") return formatStoredJakartaTimestamp(value);
  if (Array.isArray(value)) return value.map((item) => serializeWibTimestamps(item));
  if (
    value &&
    (Object.getPrototypeOf(value) === Object.prototype ||
      Object.getPrototypeOf(value) === null)
  ) {
    return Object.fromEntries(
      Object.entries(value).map(([childKey, childValue]) => [
        childKey,
        serializeWibTimestamps(childValue, childKey),
      ]),
    );
  }
  return value;
};

module.exports = {
  toJakartaTimestamp,
  formatStoredJakartaTimestamp,
  wibDate,
  serializeWibTimestamps,
};
