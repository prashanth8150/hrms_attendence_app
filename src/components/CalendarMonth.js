import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { statusColors, colors } from "../config/theme";
import { localDateStr } from "../utils/datetime";

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

function isOnLeave(ds, leaves) {
  return (leaves || []).some((l) => ds >= l.start_date && ds <= l.end_date);
}

// A month grid colored by attendance status, with holidays and leave overlaid.
// Every date is tappable so future dates can be used to apply for leave.
export default function CalendarMonth({ year, month, records, holidays, leaves, onDayPress }) {
  const byDate = Object.fromEntries(records.map((r) => [r.work_date, r]));
  const holidayByDate = Object.fromEntries(holidays.map((h) => [h.holiday_date, h]));
  const todayStr = localDateStr();

  const daysInMonth = new Date(year, month, 0).getDate();
  const startOffset = new Date(year, month - 1, 1).getDay();
  const cells = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  const dateStr = (d) => `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

  return (
    <View>
      <View style={styles.weekRow}>
        {WEEKDAYS.map((w, i) => <Text key={i} style={styles.weekday}>{w}</Text>)}
      </View>
      <View style={styles.grid}>
        {cells.map((d, i) => {
          if (d === null) return <View key={i} style={styles.cell} />;
          const ds = dateStr(d);
          const record = byDate[ds];
          const holiday = holidayByDate[ds];
          const leave = isOnLeave(ds, leaves);
          let bg = colors.white, fg = colors.text;
          if (holiday) { bg = "#efe6ff"; fg = "#6a3fc9"; }
          else if (record?.status && statusColors[record.status]) { bg = statusColors[record.status].bg; fg = statusColors[record.status].fg; }
          else if (leave) { bg = statusColors.on_leave.bg; fg = statusColors.on_leave.fg; }
          return (
            <TouchableOpacity
              key={i}
              testID={`day-${ds}`}
              style={[styles.cell, styles.dayCell, { backgroundColor: bg, borderColor: ds === todayStr ? colors.orange : colors.border }]}
              onPress={() => onDayPress && onDayPress(ds)}
            >
              <Text style={[styles.dayText, { color: fg }]}>{d}</Text>
              {record?.outside_office_any ? <View style={styles.flagDot} /> : null}
              {record?.reentry_count > 0 ? <View style={styles.reentryDot} /> : null}
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  weekRow: { flexDirection: "row", marginBottom: 6 },
  weekday: { flex: 1, textAlign: "center", fontSize: 11, color: colors.textMuted, fontWeight: "600" },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  cell: { width: "14.28%", aspectRatio: 1, padding: 2 },
  dayCell: { borderRadius: 8, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  dayText: { fontSize: 12.5, fontWeight: "600" },
  reentryDot: { position: "absolute", bottom: 4, right: 5, width: 5, height: 5, borderRadius: 3, backgroundColor: colors.orange },
  flagDot: { position: "absolute", top: 4, right: 5, width: 5, height: 5, borderRadius: 3, backgroundColor: colors.danger },
});
