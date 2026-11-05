import client from "../api/client";

// Sends a clock-in/out. With a selfie it must be multipart; without, plain JSON.
// `reason` is only used when checking in AGAIN after having clocked out earlier that day.
export function postPunch(kind, { location, selfie, reason, workLocationId }) {
  if (selfie) {
    const form = new FormData();
    form.append("selfie", selfie);
    if (workLocationId != null) form.append("work_location_id", String(workLocationId));
    if (location) {
      form.append("latitude", String(location.latitude));
      form.append("longitude", String(location.longitude));
    }
    if (reason) form.append("reason", reason);
    return client.post(`/attendance/${kind}`, form, { headers: { "Content-Type": "multipart/form-data" }, timeout: 45000 });
  }
  return client.post(`/attendance/${kind}`, {
    ...(location || {}),
    ...(reason ? { reason } : {}),
    ...(workLocationId != null ? { work_location_id: workLocationId } : {}),
  });
}
