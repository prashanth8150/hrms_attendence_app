import { useEffect, useState } from "react";
import { Image, View, Text, StyleSheet } from "react-native";
import client, { tokenStorage } from "../api/client";
import { API_BASE_URL } from "../config/env";
import { colors } from "../config/theme";

// Selfies are private, so the image request must carry the login token.
// `path` is the API path of the image, e.g. /attendance/sessions/12/selfie/in
export default function SelfieImage({ path, size = 96 }) {
  const [token, setToken] = useState(null);
  const [failed, setFailed] = useState(false);
  const [retried, setRetried] = useState(false);

  useEffect(() => { tokenStorage.get().then(setToken); }, [path]);

  // If the access token expired while the screen was open, one cheap authed call makes
  // the API client refresh it; then try the image once more before giving up.
  const onError = async () => {
    if (!retried) {
      setRetried(true);
      try { await client.get("/auth/me"); setToken(await tokenStorage.get()); return; } catch { /* fall through */ }
    }
    setFailed(true);
  };

  if (failed) return <View style={[styles.box, { width: size, height: size }]}><Text style={styles.note}>Selfie unavailable</Text></View>;
  if (!token) return <View style={[styles.box, { width: size, height: size }]} />;
  return (
    <Image
      source={{ uri: `${API_BASE_URL}${path}`, headers: { Authorization: `Bearer ${token}` } }}
      style={[styles.img, { width: size, height: size }]}
      onError={onError}
    />
  );
}

const styles = StyleSheet.create({
  img: { borderRadius: 10, backgroundColor: colors.border },
  box: { borderRadius: 10, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
  note: { fontSize: 10.5, color: colors.textMuted, textAlign: "center", paddingHorizontal: 4 },
});
