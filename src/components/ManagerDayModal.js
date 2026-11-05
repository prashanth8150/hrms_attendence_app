import { useEffect, useState } from "react";
import { Modal, View, Text, TextInput, StyleSheet, TouchableOpacity, ScrollView } from "react-native";
import client from "../api/client";
import Button from "./Button";
import Banner from "./Banner";
import { officeHHMM, isValidHHMM, officeIso, fmtLongDate } from "../utils/datetime";
import { colors } from "../config/theme";

const STATUS_CHOICES = [
  { key: null, label: "Automatic" },
  { key: "present", label: "Present" },
  { key: "half_day", label: "Half day" },
  { key: "absent", label: "Absent" },
];

function Chip({ label, active, onPress, testID }) {
  return (
    <TouchableOpacity testID={testID} onPress={onPress} style={[styles.chip, active && styles.chipActive]}>
      <Text style={[styles.chipText, active && { color: colors.white }]}>{label}</Text>
    </TouchableOpacity>
  );
}

// A manager / HR Ops correcting someone else's day, directly — no request needed.
//  mode "edit"       : change check-in / check-out times (add or remove check-ins, or mark absent)
//  mode "regularize" : excuse the day with one of the defined reasons (optionally recording the times)
// Every change is stamped with who made it, when, and why; the employee gets a push.
export default function ManagerDayModal({ visible, mode, user, date, record, onClose, onDone }) {
  const [reasons, setReasons] = useState([]);
  const [reasonId, setReasonId] = useState(null);
  const [note, setNote] = useState("");
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const sessions = record?.sessions || [];
  const hasSessions = sessions.length > 0;

  useEffect(() => {
    if (!visible) return;
    setReasonId(null); setNote(""); setError(""); setStatus(null);
    if (mode === "edit") {
      setRows(sessions.map((s) => ({ id: s.id ?? null, inn: officeHHMM(s.clock_in), out: s.clock_out ? officeHHMM(s.clock_out) : "", reason: s.reentry_reason || "" })));
    } else {
      setRows(hasSessions ? [] : [{ id: null, inn: "", out: "", reason: "" }]);
    }
    client.get("/attendance/regularization-reasons").then(({ data }) => setReasons(data)).catch(() => setReasons([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, mode, date]);

  const setRow = (i, patch) => setRows((rs) => rs.map((r, k) => (k === i ? { ...r, ...patch } : r)));
  const addRow = () => setRows((rs) => [...rs, { id: null, inn: "", out: "", reason: "" }]);
  const delRow = (i) => setRows((rs) => rs.filter((_, k) => k !== i));

  const submit = async () => {
    setError("");
    const filled = mode === "regularize" ? rows.filter((r) => r.inn.trim() || r.out.trim()) : rows;
    for (let i = 0; i < filled.length; i++) {
      const r = filled[i];
      if (!isValidHHMM(r.inn)) { setError(`Check-in ${i + 1}: enter a time like 09:30.`); return; }
      if (r.out.trim() && !isValidHHMM(r.out)) { setError(`Check-out ${i + 1}: enter a time like 18:00, or leave it empty if still working.`); return; }
    }
    if (mode === "regularize" && !reasonId) { setError("Pick a reason."); return; }
    if (mode === "edit" && !reasonId && note.trim().length < 3) { setError("Pick a reason (or write one) — it is kept on the audit trail."); return; }
    setSaving(true);
    try {
      if (mode === "edit") {
        const body = {
          user_id: user.id, work_date: date, reason_id: reasonId || undefined, note: note.trim() || undefined,
          sessions: filled.map((r) => ({ id: r.id || undefined, clock_in: officeIso(date, r.inn), clock_out: r.out.trim() ? officeIso(date, r.out) : null, reentry_reason: r.reason || undefined })),
        };
        if (filled.length === 0) body.status = "absent";
        else if (status) body.status = status;
        await client.put("/attendance/manager/day", body);
      } else {
        const body = { user_id: user.id, work_date: date, reason_id: reasonId, note: note.trim() || undefined };
        if (filled.length) {
          body.clock_in = officeIso(date, filled[0].inn);
          if (filled[0].out.trim()) body.clock_out = officeIso(date, filled[0].out);
        }
        await client.post("/attendance/manager/regularize", body);
      }
      onDone(mode);
    } catch (err) {
      setError(err?.response?.data?.message || "Could not save the change.");
    } finally {
      setSaving(false);
    }
  };

  if (!visible || !user || !date) return null;
  const isEdit = mode === "edit";
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <Text style={styles.title}>{isEdit ? "Edit times" : "Regularize this day"}</Text>
          <Text style={styles.subtitle}>
            {user.full_name} · {fmtLongDate(date)}. {isEdit ? "Changes apply immediately and are recorded under your name." : "Applied immediately — no request from the employee is needed."}
          </Text>

          <ScrollView style={{ maxHeight: 420 }} keyboardShouldPersistTaps="handled">
            {isEdit || !hasSessions ? (
              <>
                <Text style={styles.label}>{isEdit ? "Check-ins (24-hour, office time)" : "Times to record (optional)"}</Text>
                {rows.map((r, i) => (
                  <View key={i} style={styles.sessionBox}>
                    <View style={styles.timeRow}>
                      <Text style={styles.sessionNo}>#{i + 1}</Text>
                      <View style={{ flex: 1, marginRight: 8 }}>
                        <Text style={styles.mini}>Check-in</Text>
                        <TextInput testID={`mgr-in-${i}`} style={styles.timeInput} value={r.inn} onChangeText={(v) => setRow(i, { inn: v })} placeholder="09:30" placeholderTextColor={colors.textMuted} maxLength={5} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.mini}>Check-out</Text>
                        <TextInput testID={`mgr-out-${i}`} style={styles.timeInput} value={r.out} onChangeText={(v) => setRow(i, { out: v })} placeholder="18:00 / blank" placeholderTextColor={colors.textMuted} maxLength={5} />
                      </View>
                      {isEdit ? (
                        <TouchableOpacity testID={`mgr-del-${i}`} onPress={() => delRow(i)} style={{ paddingLeft: 10, paddingTop: 14 }}><Text style={styles.del}>✕</Text></TouchableOpacity>
                      ) : null}
                    </View>
                    {isEdit && i > 0 ? (
                      <TextInput style={[styles.input, { marginTop: 8, minHeight: 0 }]} value={r.reason} onChangeText={(v) => setRow(i, { reason: v })}
                        placeholder="Reason for checking in again (optional)" placeholderTextColor={colors.textMuted} />
                    ) : null}
                  </View>
                ))}
                {isEdit ? (
                  <TouchableOpacity testID="mgr-add" onPress={addRow}><Text style={styles.addLink}>+ Add a check-in</Text></TouchableOpacity>
                ) : null}
                {isEdit && rows.length === 0 ? <Banner variant="warn">No check-ins left — this will mark the day Absent.</Banner> : null}
              </>
            ) : (
              <Banner variant="info">This day already has check-ins. Use “Edit times” to change them; regularizing only excuses the day with a reason.</Banner>
            )}

            {isEdit && rows.length > 0 ? (
              <>
                <Text style={styles.label}>Day status</Text>
                <View style={styles.chipRow}>
                  {STATUS_CHOICES.map((c) => <Chip key={String(c.key)} label={c.label} active={status === c.key} onPress={() => setStatus(c.key)} testID={`mgr-status-${c.key || "auto"}`} />)}
                </View>
              </>
            ) : null}

            <Text style={styles.label}>Reason{isEdit ? "" : " *"}</Text>
            {reasons.map((r) => (
              <TouchableOpacity key={r.id} testID={`mgr-reason-${r.id}`} style={styles.reasonRow} onPress={() => { setError(""); setReasonId(reasonId === r.id ? null : r.id); }}>
                <View style={[styles.radio, reasonId === r.id && styles.radioActive]} />
                <Text style={styles.reasonLabel}>{r.label}</Text>
              </TouchableOpacity>
            ))}
            {reasons.length === 0 ? <Text style={styles.muted}>No reasons defined yet — you can still write one below.</Text> : null}

            <Text style={styles.label}>Note{isEdit && !reasonId ? " *" : " (optional)"}</Text>
            <TextInput testID="mgr-note" style={styles.input} value={note} onChangeText={(v) => { setError(""); setNote(v); }} multiline
              placeholder="e.g. Forgot to check out — confirmed on a call" placeholderTextColor={colors.textMuted} />
          </ScrollView>

          {error ? <View style={{ marginTop: 10 }}><Banner variant="error">{error}</Banner></View> : null}
          <View style={styles.actions}>
            <Button title="Cancel" variant="outline" onPress={onClose} style={{ flex: 1, marginRight: 8 }} />
            <Button title={isEdit ? "Save changes" : "Regularize"} onPress={submit} loading={saving} style={{ flex: 1 }} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(6,36,84,0.45)", justifyContent: "flex-end" },
  sheet: { backgroundColor: colors.white, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 30 },
  title: { fontSize: 17, fontWeight: "800", color: colors.text },
  subtitle: { fontSize: 12.5, color: colors.textMuted, marginTop: 4, marginBottom: 6, lineHeight: 18 },
  label: { fontSize: 13, fontWeight: "700", color: colors.text, marginTop: 14, marginBottom: 6 },
  mini: { fontSize: 10.5, fontWeight: "700", color: colors.textMuted, letterSpacing: 0.4, textTransform: "uppercase", marginBottom: 3 },
  sessionBox: { backgroundColor: colors.bg, borderRadius: 12, padding: 12, marginBottom: 8 },
  timeRow: { flexDirection: "row", alignItems: "flex-start" },
  sessionNo: { width: 26, fontSize: 12, fontWeight: "800", color: colors.navy, paddingTop: 22 },
  timeInput: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, backgroundColor: colors.white, paddingHorizontal: 10, paddingVertical: 9, fontSize: 15, fontWeight: "700", color: colors.text },
  del: { fontSize: 16, color: colors.danger },
  addLink: { fontSize: 13.5, fontWeight: "800", color: colors.orange, marginTop: 4, marginBottom: 4 },
  chipRow: { flexDirection: "row", flexWrap: "wrap" },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, marginRight: 8, marginBottom: 8 },
  chipActive: { backgroundColor: colors.navy, borderColor: colors.navy },
  chipText: { fontSize: 12.5, fontWeight: "700", color: colors.text },
  reasonRow: { flexDirection: "row", alignItems: "center", paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: colors.border },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: colors.border, marginRight: 10 },
  radioActive: { borderColor: colors.orange, backgroundColor: colors.orange },
  reasonLabel: { fontSize: 14.5, color: colors.text },
  muted: { color: colors.textMuted, fontSize: 12.5 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: colors.text, minHeight: 56, textAlignVertical: "top" },
  actions: { flexDirection: "row", marginTop: 16 },
});
