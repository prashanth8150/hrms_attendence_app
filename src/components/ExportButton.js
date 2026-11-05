import { useState } from "react";
import { View, Text, TouchableOpacity, ActivityIndicator, StyleSheet } from "react-native";
import { exportExcel } from "../utils/export";
import { colors } from "../config/theme";

// "⬇ Excel" pill. Shows a spinner while the workbook is built, then either a short
// confirmation or the server's reason it could not be made.
export default function ExportButton({ path, params, filename, label = "Excel", style, testID }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const run = async () => {
    setBusy(true); setMsg(null);
    try {
      await exportExcel(path, params, filename);
      setMsg({ ok: true, text: "Excel ready ✓" });
    } catch (err) {
      setMsg({ ok: false, text: err?.message || "Export failed." });
    } finally {
      setBusy(false);
      setTimeout(() => setMsg(null), 6000);
    }
  };

  return (
    <View style={[styles.wrap, style]}>
      <TouchableOpacity testID={testID} onPress={run} disabled={busy} activeOpacity={0.8} style={styles.btn}>
        {busy ? <ActivityIndicator size="small" color={colors.orangeDark} /> : <Text style={styles.text}>⬇ {label}</Text>}
      </TouchableOpacity>
      {msg ? <Text style={[styles.msg, { color: msg.ok ? colors.green : colors.danger }]}>{msg.text}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: "flex-end" },
  btn: { flexDirection: "row", alignItems: "center", justifyContent: "center", minWidth: 84, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: colors.orangeBg, borderWidth: 1, borderColor: colors.orangeBg100 },
  text: { fontSize: 12.5, fontWeight: "800", color: colors.orangeDark },
  msg: { fontSize: 11, fontWeight: "600", marginTop: 3, maxWidth: 200, textAlign: "right" },
});
