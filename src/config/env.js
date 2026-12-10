// Live Flask backend. The local backend folder is used as the route reference.
export const API_BASE_URL = "https://hrms.anametaiot.com/api";

// The office timezone, in minutes ahead of UTC (India = 330). Managers type correction
// times in this zone, and the backend judges "which day is this?" in the same zone
// (DISPLAY_TZ_OFFSET_MINUTES on the server) — keep the two equal.
export const OFFICE_TZ_OFFSET_MINUTES = 330;



