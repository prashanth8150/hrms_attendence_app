import { View, Text, StyleSheet } from "react-native";
import { statusColors, colors } from "../config/theme";

const LABELS = {
  present: "Present", half_day: "Half Day", absent: "Absent", on_leave: "On Leave",
  regularized: "Regularized", not_clocked_in: "Not in yet", holiday: "Holiday", pending: "Pending Review", approved: "Approved", rejected: "Rejected",
};

export default function StatusBadge({ status }) {
  if (!status) return null;
  const c = statusColors[status] || { bg: colors.border, fg: colors.textMuted };
  return (
    <View style={[styles.badge, { backgroundColor: c.bg }]}>
      <Text style={[styles.text, { color: c.fg }]}>{LABELS[status] || status}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, alignSelf: "flex-start" },
  text: { fontSize: 12, fontWeight: "600" },
});
