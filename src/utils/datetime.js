import { OFFICE_TZ_OFFSET_MINUTES } from "../config/env";

// The backend stores UTC and sends ISO strings WITHOUT a trailing "Z", which JS would
// otherwise read as the phone's local time — shifting every time by the UTC offset
// (5h30m in India). Always parse server timestamps through this.
export function parseUtc(iso) {
  if (!iso) return null;
  const clean = iso.replace(/\.\d+/, ""); // drop microseconds; some JS engines choke on >3 digits
  return new Date(/Z$|[+-]\d\d:?\d\d$/.test(clean) ? clean : `${clean}Z`);
}

export function fmtTime(iso, withSeconds = false) {
  const d = parseUtc(iso);
  if (!d || isNaN(d)) return "—";
  return d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", ...(withSeconds ? { second: "2-digit" } : {}) });
}

// YYYY-MM-DD in the phone's LOCAL calendar (toISOString() would give the UTC date,
// which is the wrong day for Indian users between midnight and 5:30am).
export function localDateStr(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function dateFromStr(s) {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function fmtLongDate(s) {
  return dateFromStr(s).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

export const MONTH_NAMES = ["January","February","March","April","May","June","July","August","September","October","November","December"];

// 3.47 hours -> "3h 28m" ; 0.2 -> "12m"
export function fmtHours(hours) {
  if (hours == null) return "—";
  return fmtMinutes(Math.round(hours * 60));
}

export function fmtMinutes(totalMinutes) {
  if (totalMinutes == null) return "—";
  const h = Math.floor(totalMinutes / 60), m = totalMinutes % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

// ---- Office-time helpers (manager corrections) ------------------------------------
// "2026-10-05T04:30:00" (UTC) -> "10:00" in office time, for pre-filling an edit form.
export function officeHHMM(iso) {
  const d = parseUtc(iso);
  if (!d || isNaN(d)) return "";
  const t = new Date(d.getTime() + OFFICE_TZ_OFFSET_MINUTES * 60000);
  return `${String(t.getUTCHours()).padStart(2, "0")}:${String(t.getUTCMinutes()).padStart(2, "0")}`;
}

export function isValidHHMM(s) {
  return /^([01]?\d|2[0-3]):[0-5]\d$/.test((s || "").trim());
}

// ("2026-10-05", "9:30") -> "2026-10-05T09:30:00+05:30": an unambiguous instant the API converts to UTC.
export function officeIso(dateStr, hhmm) {
  const [h, m] = hhmm.trim().split(":");
  const off = OFFICE_TZ_OFFSET_MINUTES, sign = off >= 0 ? "+" : "-", a = Math.abs(off);
  return `${dateStr}T${h.padStart(2, "0")}:${m}:00${sign}${String(Math.floor(a / 60)).padStart(2, "0")}:${String(a % 60).padStart(2, "0")}`;
}
