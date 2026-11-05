import { View, Text, StyleSheet } from "react-native";
import { colors } from "../config/theme";

function Stat({ label, value, color }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.value, color ? { color } : null]}>{value}</Text>
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

// `summary` comes from the server's calendar response, so it includes approved leave days.
export default function MonthSummary({ summary }) {
  if (!summary) return null;
  return (
    <View>
      <View style={styles.row}>
        <Stat label="Present" value={summary.present} color={colors.green} />
        <Stat label="Half Day" value={summary.half_day} color={colors.warning} />
        <Stat label="Absent" value={summary.absent} color={colors.danger} />
        <Stat label="Leave" value={summary.on_leave} color={colors.blue} />
        <Stat label="Hours" value={Math.round(summary.total_hours)} />
      </View>
      {(summary.pending_regularizations > 0 || summary.outside_office > 0 || summary.reentries > 0) && (
        <Text style={styles.foot}>
          {[
            summary.reentries > 0 ? `${summary.reentries} re-entr${summary.reentries > 1 ? "ies" : "y"}` : null,
            summary.pending_regularizations > 0 ? `${summary.pending_regularizations} request(s) pending` : null,
            summary.outside_office > 0 ? `${summary.outside_office} day(s) outside office` : null,
          ].filter(Boolean).join("  ·  ")}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 },
  stat: { alignItems: "center", flex: 1 },
  value: { fontSize: 19, fontWeight: "800", color: colors.text },
  label: { fontSize: 10.5, color: colors.textMuted, marginTop: 2, textTransform: "uppercase", letterSpacing: 0.3 },
  foot: { fontSize: 11.5, color: colors.textMuted, textAlign: "center", marginTop: 8 },
});
