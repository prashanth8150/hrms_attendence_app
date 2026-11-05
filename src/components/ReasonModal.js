import { useEffect, useState } from "react";
import { Modal, View, Text, TextInput, TouchableOpacity, StyleSheet, KeyboardAvoidingView, Platform } from "react-native";
import Button from "./Button";
import Banner from "./Banner";
import { colors } from "../config/theme";

const QUICK_REASONS = [
  "Clocked out by mistake",
  "Stepped out for work",
  "Break / lunch",
  "Phone or network issue",
];

// Asked when someone checks in AGAIN after clocking out earlier the same day.
// The reason is saved with that session and shown to their manager.
export default function ReasonModal({ visible, lastCheckOut, onCancel, onSubmit }) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  useEffect(() => { if (visible) { setReason(""); setError(""); } }, [visible]);

  const submit = () => {
    if (reason.trim().length < 3) { setError("Please enter a reason (at least 3 characters)."); return; }
    onSubmit(reason.trim());
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onCancel}>
      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={styles.sheet}>
          <Text style={styles.title}>Check in again</Text>
          <Text style={styles.sub}>
            {lastCheckOut ? `You clocked out at ${lastCheckOut}. ` : ""}Tell us why you're checking in again — your manager will see this.
          </Text>

          <View style={styles.chips}>
            {QUICK_REASONS.map((q) => (
              <TouchableOpacity key={q} style={[styles.chip, reason === q && styles.chipActive]} onPress={() => { setReason(q); setError(""); }}>
                <Text style={[styles.chipText, reason === q && { color: colors.white }]}>{q}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>Reason</Text>
          <TextInput
            style={styles.input} value={reason} onChangeText={(t) => { setReason(t); setError(""); }}
            placeholder="Or type your own reason" placeholderTextColor={colors.textMuted} maxLength={255} multiline
          />
          {error ? <Banner variant="error">{error}</Banner> : null}

          <View style={styles.actions}>
            <Button title="Cancel" variant="outline" onPress={onCancel} style={{ flex: 1, marginRight: 8 }} />
            <Button title="Continue" onPress={submit} style={{ flex: 1 }} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(6,36,84,0.45)", justifyContent: "flex-end" },
  sheet: { backgroundColor: colors.white, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 32 },
  title: { fontSize: 17, fontWeight: "800", color: colors.text },
  sub: { fontSize: 12.5, color: colors.textMuted, marginTop: 4, marginBottom: 14, lineHeight: 18 },
  chips: { flexDirection: "row", flexWrap: "wrap", marginBottom: 6 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border, marginRight: 8, marginBottom: 8 },
  chipActive: { backgroundColor: colors.orange, borderColor: colors.orange },
  chipText: { fontSize: 12.5, fontWeight: "600", color: colors.text },
  label: { fontSize: 13, fontWeight: "600", color: colors.text, marginTop: 8, marginBottom: 6 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: colors.text, minHeight: 60, textAlignVertical: "top" },
  actions: { flexDirection: "row", marginTop: 16 },
});
