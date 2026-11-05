import { useEffect, useState } from "react";
import { ActivityIndicator, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import client from "../api/client";
import { fmtLongDate } from "../utils/datetime";
import Button from "./Button";
import Banner from "./Banner";
import { colors } from "../config/theme";

export default function ApplyLeaveModal({ visible, date, onClose, onDone }) {
  const [leaveTypes, setLeaveTypes] = useState([]);
  const [leaveTypeId, setLeaveTypeId] = useState(null);
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!visible) return undefined;
    let active = true;

    const loadTypes = async () => {
      setLoading(true);
      setError("");
      setLeaveTypes([]);
      setLeaveTypeId(null);
      setReason("");
      try {
        const { data } = await client.get("/leave/types");
        if (!Array.isArray(data)) throw new Error("The server returned invalid leave types.");
        if (active) {
          setLeaveTypes(data);
          setLeaveTypeId(data[0]?.id ?? null);
          if (!data.length) setError("No leave types are configured. Please contact HR Operations.");
        }
      } catch (err) {
        if (active) setError(err?.response?.data?.message || err.message || "Could not load leave types.");
      } finally {
        if (active) setLoading(false);
      }
    };

    loadTypes();
    return () => { active = false; };
  }, [visible, reloadKey]);

  const submit = async () => {
    if (!leaveTypeId) { setError("Please select a leave type."); return; }
    if (!reason.trim()) { setError("Please enter a reason for your leave."); return; }

    setSaving(true);
    setError("");
    try {
      await client.post("/leave/apply", {
        start_date: date,
        end_date: date,
        leave_type_id: leaveTypeId,
        reason: reason.trim(),
      });
      onDone();
    } catch (err) {
      setError(err?.response?.data?.message || "Could not submit your leave request.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <Text style={styles.title}>Apply for Leave</Text>
          <Text style={styles.subtitle}>{date ? fmtLongDate(date) : ""} · Your manager will review this request.</Text>

          {loading ? (
            <ActivityIndicator color={colors.orange} size="large" style={styles.loader} />
          ) : error && leaveTypes.length === 0 ? (
            <>
              <Banner variant="error">{error}</Banner>
              <Button title="Retry" variant="outline" onPress={() => setReloadKey((key) => key + 1)} style={{ marginTop: 12 }} />
            </>
          ) : (
            <>
              <Text style={styles.label}>Leave type</Text>
              <ScrollView style={styles.typeList} nestedScrollEnabled>
                {leaveTypes.map((type) => {
                  const selected = leaveTypeId === type.id;
                  return (
                    <TouchableOpacity
                      key={type.id}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: selected }}
                      style={[styles.typeRow, selected && styles.typeRowSelected]}
                      onPress={() => { setLeaveTypeId(type.id); setError(""); }}
                    >
                      <View style={[styles.radio, selected && styles.radioSelected]}>
                        {selected ? <View style={styles.radioDot} /> : null}
                      </View>
                      <Text style={styles.typeName}>{type.name}</Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <Text style={styles.label}>Reason</Text>
              <TextInput
                style={styles.reasonInput}
                value={reason}
                onChangeText={(value) => { setReason(value); setError(""); }}
                placeholder="Why are you requesting leave?"
                placeholderTextColor={colors.textMuted}
                maxLength={500}
                multiline
                textAlignVertical="top"
              />
            </>
          )}

          {error && leaveTypes.length > 0 ? <Banner variant="error">{error}</Banner> : null}

          <View style={styles.actions}>
            <Button title="Cancel" variant="outline" onPress={onClose} disabled={saving} style={{ flex: 1, marginRight: 8 }} />
            <Button
              title={saving ? "Submitting..." : "Submit Request"}
              onPress={submit}
              loading={saving}
              disabled={loading || saving || !!error && leaveTypes.length === 0 || !leaveTypeId}
              style={{ flex: 1 }}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(6,36,84,0.45)", justifyContent: "flex-end" },
  sheet: { backgroundColor: colors.white, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 32, maxHeight: "90%" },
  title: { fontSize: 17, fontWeight: "800", color: colors.text },
  subtitle: { fontSize: 12.5, color: colors.textMuted, marginTop: 4, marginBottom: 12 },
  loader: { paddingVertical: 24 },
  label: { fontSize: 13, fontWeight: "600", color: colors.text, marginTop: 10, marginBottom: 6 },
  typeList: { maxHeight: 150 },
  typeRow: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 11, marginBottom: 7 },
  typeRowSelected: { borderColor: colors.orange, backgroundColor: colors.orangeBg },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: colors.border, alignItems: "center", justifyContent: "center", marginRight: 10 },
  radioSelected: { borderColor: colors.orange },
  radioDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.orange },
  typeName: { fontSize: 14, color: colors.text, fontWeight: "600" },
  reasonInput: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: colors.text, minHeight: 70 },
  actions: { flexDirection: "row", marginTop: 18 },
});
