import { Modal, View, Text, ScrollView, StyleSheet, TouchableOpacity } from "react-native";
import StatusBadge from "./StatusBadge";
import SelfieImage from "./SelfieImage";
import Button from "./Button";
import { fmtTime, fmtLongDate, fmtHours, fmtMinutes } from "../utils/datetime";
import { openInMaps } from "../utils/maps";
import { colors } from "../config/theme";

function Punch({ label, locationLabel, time, note, lat, lng, within, selfiePath }) {
  return (
    <View style={styles.punch}>
      <Text style={styles.punchLabel}>{label}</Text>
      <Text style={styles.punchTime}>{fmtTime(time, true)}</Text>
      {note ? <Text style={styles.note}>“{note}”</Text> : null}
      {lat != null && lng != null ? (
        <View style={{ marginTop: 6 }}>
          <Text style={[styles.geoStatus, within === false && styles.geoOutside]}>
            {locationLabel}: {within === true ? "In office" : within === false ? "Outside office" : "Location recorded"}
          </Text>
          <Text style={styles.meta}>
            {lat.toFixed(4)}, {lng.toFixed(4)}
          </Text>
          <TouchableOpacity onPress={() => openInMaps(lat, lng)}><Text style={styles.link}>Open in Maps ›</Text></TouchableOpacity>
        </View>
      ) : <Text style={[styles.meta, { marginTop: 6 }]}>No location recorded</Text>}
      {selfiePath ? <View style={{ marginTop: 8 }}><SelfieImage path={selfiePath} size={92} /></View> : null}
    </View>
  );
}

// "Away 15m — checked in again at 12:41" + the reason the person gave. This is the
// part a manager most wants to see, so it stands out between the two sessions.
function ReentryConnector({ session }) {
  return (
    <View style={styles.reentry}>
      <Text style={styles.reentryHead}>
        ↻ Checked in again at {fmtTime(session.clock_in)}
        {session.gap_minutes_before != null ? `  ·  away ${fmtMinutes(session.gap_minutes_before)}` : ""}
      </Text>
      <Text style={styles.reentryReasonLabel}>REASON GIVEN</Text>
      <Text style={styles.reentryReason}>“{session.reentry_reason || "No reason recorded"}”</Text>
    </View>
  );
}

function SessionCard({ session, recordId, total }) {
  const selfie = (kind, has) => !has ? null : session.id ? `/attendance/sessions/${session.id}/selfie/${kind}` : `/attendance/records/${recordId}/selfie/${kind}`;
  return (
    <View style={styles.session}>
      <View style={styles.sessionHead}>
        <Text style={styles.sessionTitle}>{total > 1 ? `SESSION ${session.session_no}` : "ATTENDANCE"}</Text>
        <Text style={styles.sessionDur}>
          {session.clock_out ? fmtHours(session.duration_hours) : "In progress"}
        </Text>
      </View>
      {session.work_location_name ? <Text style={styles.workLocation}>Work location: {session.work_location_name}</Text> : null}
      <View style={styles.punchRow}>
        <Punch label="CHECK-IN" locationLabel="Check-in" time={session.clock_in} note={session.clock_in_note} lat={session.clock_in_lat} lng={session.clock_in_lng}
          within={session.clock_in_within_geofence} selfiePath={selfie("in", session.has_clock_in_selfie)} />
        {session.clock_out ? (
          <Punch label="CHECK-OUT" locationLabel="Check-out" time={session.clock_out} note={session.clock_out_note} lat={session.clock_out_lat} lng={session.clock_out_lng}
            within={session.clock_out_within_geofence} selfiePath={selfie("out", session.has_clock_out_selfie)} />
        ) : (
          <View style={styles.punch}><Text style={styles.punchLabel}>CHECK-OUT</Text><Text style={styles.stillIn}>Still clocked in</Text></View>
        )}
      </View>
    </View>
  );
}

// One day, in full — every check-in/out session with where and when, the reason for any
// re-check-in, selfies and regularization history. Used for a person's own days and by
// managers for their team members' days.
export default function DayDetailModal({ visible, loading, date, record, holidayName, leave, onClose, canRegularize, onRegularize, canApplyLeave, onApplyLeave, canManage, onEditTimes, onManagerRegularize }) {
  if (!visible || !date) return null;
  const r = record;
  const sessions = r?.sessions || [];
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{fmtLongDate(date)}</Text>
              <View style={{ flexDirection: "row", marginTop: 6, flexWrap: "wrap" }}>
                {r?.status ? <StatusBadge status={r.status} /> : null}
                {holidayName ? <Text style={[styles.tag, { color: "#6a3fc9", backgroundColor: "#efe6ff" }]}>Holiday · {holidayName}</Text> : null}
                {leave ? <Text style={[styles.tag, { color: colors.blue, backgroundColor: colors.blueBg }]}>{leave.status === "pending" ? "Leave request pending" : "On leave"}{leave.leave_type ? ` · ${leave.leave_type}` : ""}</Text> : null}
                {r?.reentry_count > 0 ? <Text style={[styles.tag, { color: colors.orangeDark, backgroundColor: colors.orangeBg100 }]}>{r.reentry_count} re-entr{r.reentry_count > 1 ? "ies" : "y"}</Text> : null}
              </View>
            </View>
            <TouchableOpacity onPress={onClose}><Text style={styles.close}>✕</Text></TouchableOpacity>
          </View>

          <ScrollView style={{ maxHeight: 480 }} contentContainerStyle={{ paddingBottom: 8 }}>
            {loading ? <Text style={styles.empty}>Loading…</Text> : sessions.length === 0 ? (
              <Text style={styles.empty}>
                {holidayName ? "Holiday — no attendance expected." : leave ? "Approved leave — no attendance expected." : "No check-in or check-out was recorded for this day."}
              </Text>
            ) : (
              <>
                <View style={styles.totals}>
                  <View style={styles.totalBox}><Text style={styles.totalValue}>{fmtHours(r.total_hours)}</Text><Text style={styles.totalLabel}>Worked</Text></View>
                  <View style={styles.totalBox}><Text style={styles.totalValue}>{sessions.length}</Text><Text style={styles.totalLabel}>{sessions.length > 1 ? "Sessions" : "Session"}</Text></View>
                  {sessions.length > 1 ? <View style={styles.totalBox}><Text style={[styles.totalValue, { color: colors.orangeDark }]}>{fmtMinutes(r.away_minutes || 0)}</Text><Text style={styles.totalLabel}>Away</Text></View> : null}
                </View>
                {sessions.map((s) => (
                  <View key={s.session_no}>
                    {s.is_reentry ? <ReentryConnector session={s} /> : null}
                    <SessionCard session={s} recordId={r.id} total={sessions.length} />
                  </View>
                ))}
              </>
            )}

            {r?.regularization_status ? (
              <View style={styles.regBlock}>
                <Text style={styles.punchLabel}>REGULARIZATION</Text>
                <StatusBadge status={r.regularization_status} />
                {r.regularization_reason_label ? <Text style={styles.meta}>Reason: {r.regularization_reason_label}</Text> : null}
                {r.regularization_note ? <Text style={styles.meta}>Note: {r.regularization_note}</Text> : null}
                {r.regularization_reviewed_by_name ? <Text style={styles.meta}>Reviewed by {r.regularization_reviewed_by_name}</Text> : null}
                {r.regularization_review_comment ? <Text style={styles.meta}>Comment: {r.regularization_review_comment}</Text> : null}
              </View>
            ) : null}
            {r?.edited_by_name ? (
              <View style={styles.editBlock}>
                <Text style={styles.punchLabel}>CORRECTED BY MANAGER</Text>
                <Text style={styles.meta}>{r.edited_by_name}{r.edited_at ? ` · ${fmtTime(r.edited_at)}` : ""}</Text>
                {r.edit_note ? <Text style={styles.meta}>“{r.edit_note}”</Text> : null}
              </View>
            ) : null}
          </ScrollView>

          {canManage ? (
            <View style={styles.manageRow}>
              <Button title="Edit times" variant="outline" onPress={onEditTimes} style={{ flex: 1, marginRight: 8 }} testID="day-edit-times" />
              {!r?.is_regularized ? <Button title="Regularize" onPress={onManagerRegularize} style={{ flex: 1 }} testID="day-regularize" /> : null}
            </View>
          ) : null}
          {canRegularize ? <Button title="Request Regularization" onPress={onRegularize} style={{ marginTop: 12 }} /> : null}
          {canApplyLeave ? <Button title="Apply Leave" variant="outline" onPress={onApplyLeave} style={{ marginTop: 12 }} /> : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(6,36,84,0.45)", justifyContent: "flex-end" },
  sheet: { backgroundColor: colors.white, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 30 },
  header: { flexDirection: "row", alignItems: "flex-start", marginBottom: 12 },
  title: { fontSize: 16.5, fontWeight: "800", color: colors.text },
  close: { fontSize: 18, color: colors.textMuted, paddingLeft: 12 },
  tag: { fontSize: 12, fontWeight: "600", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, marginLeft: 6, overflow: "hidden" },
  totals: { flexDirection: "row", marginBottom: 12 },
  totalBox: { flex: 1, backgroundColor: colors.bg, borderRadius: 12, paddingVertical: 10, alignItems: "center", marginRight: 8 },
  totalValue: { fontSize: 18, fontWeight: "800", color: colors.text },
  totalLabel: { fontSize: 10.5, color: colors.textMuted, textTransform: "uppercase", letterSpacing: 0.4, marginTop: 2 },
  session: { backgroundColor: colors.bg, borderRadius: 14, padding: 12, marginBottom: 4 },
  sessionHead: { flexDirection: "row", justifyContent: "space-between", marginBottom: 8 },
  sessionTitle: { fontSize: 11, fontWeight: "800", color: colors.navy, letterSpacing: 0.6 },
  sessionDur: { fontSize: 12, fontWeight: "700", color: colors.textMuted },
  workLocation: { color: colors.orangeDark, fontSize: 11.5, fontWeight: "700", marginBottom: 8 },
  punchRow: { flexDirection: "row" },
  punch: { flex: 1, backgroundColor: colors.white, borderRadius: 10, padding: 10, marginRight: 8 },
  punchLabel: { fontSize: 10.5, fontWeight: "700", color: colors.textMuted, letterSpacing: 0.5, marginBottom: 3 },
  punchTime: { fontSize: 17, fontWeight: "800", color: colors.text },
  stillIn: { fontSize: 14, fontWeight: "700", color: colors.green, marginTop: 4 },
  note: { fontSize: 12, color: colors.textMuted, fontStyle: "italic", marginTop: 3 },
  meta: { fontSize: 11.5, color: colors.textMuted, marginTop: 2 },
  geoStatus: { color: colors.green, fontSize: 11.5, fontWeight: "700" },
  geoOutside: { color: colors.danger },
  link: { fontSize: 12, color: colors.orange, fontWeight: "700", marginTop: 3 },
  reentry: { borderLeftWidth: 4, borderLeftColor: colors.orange, backgroundColor: colors.orangeBg, borderRadius: 10, padding: 12, marginVertical: 8 },
  reentryHead: { fontSize: 12.5, fontWeight: "800", color: colors.orangeDark },
  reentryReasonLabel: { fontSize: 10, fontWeight: "700", color: colors.textMuted, letterSpacing: 0.6, marginTop: 8 },
  reentryReason: { fontSize: 14.5, fontWeight: "600", color: colors.text, marginTop: 2, lineHeight: 20 },
  editBlock: { backgroundColor: colors.orangeBg, borderRadius: 12, padding: 14, marginTop: 10 },
  manageRow: { flexDirection: "row", marginTop: 12 },
  regBlock: { backgroundColor: colors.bg, borderRadius: 12, padding: 14, marginTop: 10 },
  empty: { textAlign: "center", color: colors.textMuted, fontSize: 13.5, paddingVertical: 28 },
});
