import { useEffect, useState } from "react";
import { Modal, View, Text, TextInput, StyleSheet, TouchableOpacity, ScrollView } from "react-native";
import client from "../api/client";
import Button from "./Button";
import Banner from "./Banner";
import { colors } from "../config/theme";

export default function RegularizeModal({ visible, record, onClose, onDone }) {
  const [reasons, setReasons] = useState([]);
  const [reasonId, setReasonId] = useState(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setReasonId(null); setNote(""); setError("");
    client.get("/attendance/regularization-reasons").then(({ data }) => setReasons(data)).catch(() => setReasons([]));
  }, [visible]);

  const submit = async () => {
    if (!reasonId) { setError("Please pick a reason."); return; }
    setSaving(true); setError("");
    try {
      await client.post("/attendance/regularize-request", { work_date: record.work_date, reason_id: reasonId, note });
      onDone();
    } catch (err) {
      setError(err?.response?.data?.message || "Could not submit the request.");
    } finally {
      setSaving(false);
    }
  };

  if (!record) return null;
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <Text style={styles.title}>Request Regularization</Text>
          <Text style={styles.subtitle}>For {record.work_date}. Your manager or HR Operations will review this.</Text>

          <ScrollView style={{ maxHeight: 180 }}>
            {reasons.map((r) => (
              <TouchableOpacity key={r.id} style={[styles.reasonRow, reasonId === r.id && styles.reasonRowActive]} onPress={() => { setError(""); setReasonId(r.id); }}>
                <View style={[styles.radio, reasonId === r.id && styles.radioActive]} />
                <Text style={styles.reasonLabel}>{r.label}</Text>
              </TouchableOpacity>
            ))}
            {reasons.length === 0 && (
              <Text style={{ color: colors.textMuted, fontSize: 13 }}>No reasons set up yet — ask your manager or HR Operations to add one.</Text>
            )}
          </ScrollView>

          <Text style={styles.label}>Note (optional)</Text>
          <TextInput
            style={styles.input}
            value={note}
            onChangeText={setNote}
            placeholder="Any extra detail for your manager..."
            placeholderTextColor={colors.textMuted}
            multiline
          />

          {error ? <Banner variant="error">{error}</Banner> : null}

          <View style={styles.actions}>
            <Button title="Cancel" variant="outline" onPress={onClose} style={{ flex: 1, marginRight: 8 }} />
            <Button title={saving ? "Submitting..." : "Submit"} onPress={submit} loading={saving} disabled={reasons.length === 0} style={{ flex: 1 }} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(6,36,84,0.45)", justifyContent: "flex-end" },
  sheet: { backgroundColor: colors.white, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 32 },
  title: { fontSize: 17, fontWeight: "800", color: colors.text },
  subtitle: { fontSize: 12.5, color: colors.textMuted, marginTop: 4, marginBottom: 14 },
  reasonRow: { flexDirection: "row", alignItems: "center", paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border },
  reasonRowActive: {},
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: colors.border, marginRight: 10 },
  radioActive: { borderColor: colors.orange, backgroundColor: colors.orange },
  reasonLabel: { fontSize: 14.5, color: colors.text },
  label: { fontSize: 13, fontWeight: "600", color: colors.text, marginTop: 14, marginBottom: 6 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: colors.text, minHeight: 60, textAlignVertical: "top" },
  actions: { flexDirection: "row", marginTop: 18 },
});
