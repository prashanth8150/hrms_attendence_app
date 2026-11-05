import { useState } from "react";
import { Modal, View, Text, TextInput, StyleSheet } from "react-native";
import client from "../api/client";
import Button from "./Button";
import Banner from "./Banner";
import { colors } from "../config/theme";

export default function ReviewModal({ visible, record, onClose, onDone }) {
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const act = async (action) => {
    if (action === "reject" && !comment.trim()) { setError("A comment explaining the rejection is required."); return; }
    setSaving(true); setError("");
    try {
      await client.post(`/attendance/regularization-requests/${record.id}/${action}`, { comment });
      onDone();
    } catch (err) {
      setError(err?.response?.data?.message || "Could not process this request.");
    } finally {
      setSaving(false);
    }
  };

  if (!record) return null;
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <Text style={styles.title}>Regularization Request</Text>
          <Text style={styles.subtitle}>{record.employee_name} — {record.work_date}</Text>

          <View style={styles.detailBox}>
            <Text style={styles.detailLine}><Text style={styles.bold}>Reason: </Text>{record.regularization_reason_label}</Text>
            {record.regularization_note ? (
              <Text style={[styles.detailLine, { marginTop: 6 }]}><Text style={styles.bold}>Note: </Text>{record.regularization_note}</Text>
            ) : null}
          </View>

          <Text style={styles.label}>Your Comment (required to reject)</Text>
          <TextInput style={styles.input} value={comment} onChangeText={setComment} multiline placeholder="Optional when approving; required when rejecting" placeholderTextColor={colors.textMuted} />

          {error ? <Banner variant="error">{error}</Banner> : null}

          <View style={styles.actions}>
            <Button title="Cancel" variant="outline" onPress={onClose} style={{ flex: 1, marginRight: 8 }} />
            <Button title="Reject" variant="danger" onPress={() => act("reject")} loading={saving} style={{ flex: 1, marginRight: 8 }} />
            <Button title="Approve" onPress={() => act("approve")} loading={saving} style={{ flex: 1 }} />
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
  detailBox: { backgroundColor: colors.bg, borderRadius: 10, padding: 12, marginBottom: 14 },
  detailLine: { fontSize: 13, color: colors.text },
  bold: { fontWeight: "700" },
  label: { fontSize: 13, fontWeight: "600", color: colors.text, marginBottom: 6 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: colors.text, minHeight: 60, textAlignVertical: "top" },
  actions: { flexDirection: "row", marginTop: 16 },
});
