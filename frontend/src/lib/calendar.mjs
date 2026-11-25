/**
 * Pure calendar helpers for the DatePicker.
 *
 * Dates are handled as plain `YYYY-MM-DD` strings, never as Date objects, so a
 * day never shifts because of the browser's timezone. This matters here: the
 * app renders factory time in Asia/Jakarta while clients may sit in other zones.
 */

export const MONTH_NAMES = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

// Monday-first, matching Indonesian calendar convention.
export const WEEKDAY_NAMES = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Parse `YYYY-MM-DD` into parts, rejecting impossible dates such as 2026-02-31.
 *
 * @param {string} value
 * @returns {{year: number, month: number, day: number}|null} month is 0-based.
 */
export function parseISODate(value) {
  const match = ISO_DATE.exec(String(value ?? "").trim());
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);

  if (month < 0 || month > 11) return null;
  if (day < 1 || day > daysInMonth(year, month)) return null;

  return { year, month, day };
}

/**
 * Format parts back into `YYYY-MM-DD`.
 *
 * @param {number} year
 * @param {number} month - 0-based.
 * @param {number} day
 * @returns {string}
 */
export function toISODate(year, month, day) {
  const mm = String(month + 1).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return `${year}-${mm}-${dd}`;
}

/**
 * Number of days in a month, accounting for leap years.
 *
 * @param {number} year
 * @param {number} month - 0-based.
 * @returns {number}
 */
export function daysInMonth(year, month) {
  return new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
}

/**
 * Weekday index of the 1st of a month, Monday-first (0 = Monday).
 *
 * @param {number} year
 * @param {number} month - 0-based.
 * @returns {number}
 */
export function firstWeekdayIndex(year, month) {
  // getUTCDay() is Sunday-first; shift so Monday is 0.
  const sundayFirst = new Date(Date.UTC(year, month, 1)).getUTCDay();
  return (sundayFirst + 6) % 7;
}

/**
 * Build the calendar grid for a month: leading blanks, then day numbers.
 *
 * @param {number} year
 * @param {number} month - 0-based.
 * @returns {(number|null)[]} Length is a whole number of weeks.
 */
export function buildMonthGrid(year, month) {
  const total = daysInMonth(year, month);
  const lead = firstWeekdayIndex(year, month);

  const cells = Array.from({ length: lead }, () => null);
  for (let day = 1; day <= total; day += 1) cells.push(day);
  while (cells.length % 7 !== 0) cells.push(null);

  return cells;
}

/**
 * Move a month by `delta`, rolling the year over as needed.
 *
 * @param {number} year
 * @param {number} month - 0-based.
 * @param {number} delta
 * @returns {{year: number, month: number}}
 */
export function shiftMonth(year, month, delta) {
  const total = year * 12 + month + delta;
  return { year: Math.floor(total / 12), month: ((total % 12) + 12) % 12 };
}

/**
 * Render `YYYY-MM-DD` for display, e.g. "9 November 2026".
 *
 * @param {string} value
 * @returns {string} Empty string when the value is not a valid date.
 */
export function formatDisplayDate(value) {
  const parts = parseISODate(value);
  if (!parts) return "";
  return `${parts.day} ${MONTH_NAMES[parts.month]} ${parts.year}`;
}

/**
 * Today as `YYYY-MM-DD` in the given IANA timezone, defaulting to Jakarta.
 *
 * @param {string} [timeZone="Asia/Jakarta"]
 * @param {Date} [now=new Date()]
 * @returns {string}
 */
export function todayISO(timeZone = "Asia/Jakarta", now = new Date()) {
  // en-CA formats as YYYY-MM-DD, which avoids manual padding.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
