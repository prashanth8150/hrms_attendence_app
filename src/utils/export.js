// SDK 54 moved the classic download/cache API to the "legacy" entry point.
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import client, { tokenStorage } from "../api/client";
import { API_BASE_URL } from "../config/env";

const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

const query = (params) => {
  const q = Object.entries(params || {})
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join("&");
  return q ? `?${q}` : "";
};

async function fetchFile(url, dest) {
  const token = await tokenStorage.get();
  return FileSystem.downloadAsync(url, dest, { headers: { Authorization: `Bearer ${token}` } });
}

// Downloads one of the backend's /attendance/export/* workbooks with the user's own
// credentials (so the server applies exactly the same permissions and privacy rules as
// on screen), saves it, and opens the phone's share sheet — "Save to Files", Drive,
// Mail, WhatsApp, Excel. Returns the saved file's uri.
export async function exportExcel(path, params, filename) {
  const url = `${API_BASE_URL}${path}${query(params)}`;
  const dest = `${FileSystem.cacheDirectory}${filename}`;
  let res = await fetchFile(url, dest);
  if (res.status === 401) {
    // Access token expired: any normal API call refreshes it via the interceptor; then retry once.
    await client.get("/auth/me");
    res = await fetchFile(url, dest);
  }
  if (res.status !== 200) {
    let message = "Could not create the Excel file.";
    try { message = JSON.parse(await FileSystem.readAsStringAsync(res.uri)).message || message; } catch (e) { /* not JSON */ }
    try { await FileSystem.deleteAsync(res.uri, { idempotent: true }); } catch (e) { /* ignore */ }
    throw new Error(message);
  }
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(res.uri, { mimeType: XLSX, UTI: "org.openxmlformats.spreadsheetml.sheet", dialogTitle: filename });
  }
  return res.uri;
}
