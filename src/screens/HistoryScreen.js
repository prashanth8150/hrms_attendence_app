import { useCallback, useMemo, useState } from "react";
import { View, Text, StyleSheet, FlatList, TouchableOpacity, RefreshControl, ScrollView } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import StatusBadge from "../components/StatusBadge";
import RegularizeModal from "../components/RegularizeModal";
import DayDetailModal from "../components/DayDetailModal";
import CalendarMonth from "../components/CalendarMonth";
import MonthPicker from "../components/MonthPicker";
import MonthSummary from "../components/MonthSummary";
import ExportButton from "../components/ExportButton";
import { Card } from "../components/Card";
import ApplyLeaveModal from "../components/ApplyLeaveModal";
import useCalendar from "../utils/useCalendar";
import { fmtTime, fmtHours, localDateStr, MONTH_NAMES } from "../utils/datetime";
import { colors } from "../config/theme";
import { useAuth } from "../context/AuthContext";
import { ROLES } from "../config/roles";

// Match the backend: regularization can be requested for any non-holiday past day
// that is not already regularized, pending review, or covered by leave.
function canRequestRegularization(record, date, holiday, leave) {
  if (date > localDateStr() || holiday || leave) return false;
  if (record?.is_regularized || record?.status === "regularized" || record?.regularization_status === "pending") return false;
  return true;
}

export default function HistoryScreen() {
  const cal = useCalendar("/attendance/my-calendar");
  const { user } = useAuth();
  const [view, setView] = useState("calendar");
  const [picker, setPicker] = useState(false);
  const [dayOpen, setDayOpen] = useState(null);
  const [regDate, setRegDate] = useState(null);
  const [leaveDate, setLeaveDate] = useState(null);

  useFocusEffect(useCallback(() => { cal.load(); }, [cal.load]));

  const { data } = cal;
  const records = data?.records || [];
  const holidays = data?.holidays || [];
  const leaves = data?.leaves || [];

  const dayInfo = useMemo(() => {
    if (!dayOpen) return null;
    return {
      record: records.find((r) => r.work_date === dayOpen) || null,
      holiday: holidays.find((h) => h.holiday_date === dayOpen) || null,
      leave: leaves.find((l) => dayOpen >= l.start_date && dayOpen <= l.end_date) ||
        (data?.leave_requests || []).find((l) => ["pending", "approved"].includes(l.status) &&
          dayOpen >= l.start_date && dayOpen <= l.end_date) || null,
    };
  }, [dayOpen, records, holidays, leaves, data?.leave_requests]);

  const canApplyLeave = !!dayOpen && dayOpen >= localDateStr() &&
    user?.role !== ROLES.CONTRACT_EMPLOYEE && !dayInfo?.holiday && !dayInfo?.leave;

  const listRows = [...records].sort((a, b) => (a.work_date < b.work_date ? 1 : -1));

  return (
    <View style={styles.screen}>
      <View style={styles.monthRow}>
        <TouchableOpacity onPress={() => cal.shift(-1)} style={styles.monthBtn}><Text style={styles.monthBtnText}>‹</Text></TouchableOpacity>
        <TouchableOpacity onPress={() => setPicker(true)}>
          <Text style={styles.monthText}>{MONTH_NAMES[cal.month - 1]} {cal.year}  ▾</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => cal.shift(1)} style={styles.monthBtn}>
          <Text style={styles.monthBtnText}>›</Text>
        </TouchableOpacity>
        <ExportButton testID="export-my" style={styles.exportPos} path="/attendance/export/my" params={{ month: cal.month, year: cal.year }}
          filename={`My_Attendance_${cal.year}-${String(cal.month).padStart(2, "0")}.xlsx`} />
      </View>

      <View style={styles.toggleRow}>
        {["calendar", "list"].map((v) => (
          <TouchableOpacity key={v} style={[styles.toggleBtn, view === v && styles.toggleBtnActive]} onPress={() => setView(v)}>
            <Text style={[styles.toggleText, view === v && styles.toggleTextActive]}>{v === "calendar" ? "Calendar" : "List"}</Text>
          </TouchableOpacity>
        ))}
        <Text style={styles.hint}>Tap any day for its check-in / check-out</Text>
      </View>

      {cal.error ? <Text style={styles.error}>{cal.error}</Text> : null}

      {view === "calendar" ? (
        <ScrollView contentContainerStyle={{ padding: 16 }} refreshControl={<RefreshControl refreshing={cal.loading} onRefresh={cal.load} tintColor={colors.orange} />}>
          <Card><MonthSummary summary={data?.summary} /></Card>
          <Card>
            <CalendarMonth year={cal.year} month={cal.month} records={records} holidays={holidays} leaves={leaves} onDayPress={setDayOpen} />
            <View style={styles.legend}>
              <Legend label="Present" bg="#d9f5e6" color="#128a4e" />
              <Legend label="Half day" bg="#fff2d6" color="#8a5a00" />
              <Legend label="Absent" bg="#fde3e1" color={colors.danger} />
              <Legend label="Leave" bg={colors.blueBg} color={colors.blue} />
              <Legend label="Holiday" bg="#efe6ff" color="#6a3fc9" />
            </View>
            <Text style={styles.dotHint}>Orange dot = checked in again that day · red dot = punched outside the office</Text>
          </Card>
        </ScrollView>
      ) : (
        <FlatList
          data={listRows}
          keyExtractor={(r) => String(r.id)}
          contentContainerStyle={{ padding: 16 }}
          refreshControl={<RefreshControl refreshing={cal.loading} onRefresh={cal.load} tintColor={colors.orange} />}
          ListHeaderComponent={<Card><MonthSummary summary={data?.summary} /></Card>}
          ListEmptyComponent={!cal.loading && <Text style={styles.empty}>No attendance records for this month.</Text>}
          renderItem={({ item }) => (
            <TouchableOpacity style={styles.row} onPress={() => setDayOpen(item.work_date)}>
              <View style={{ flex: 1 }}>
                <Text style={styles.date}>{item.work_date}</Text>
                <Text style={styles.times}>{fmtTime(item.clock_in)} – {item.currently_clocked_in ? "now" : fmtTime(item.clock_out)}{item.total_hours ? `  ·  ${fmtHours(item.total_hours)}` : ""}</Text>
                {item.reentry_count > 0 ? <Text style={styles.reentryTag}>↻ {item.session_count} sessions</Text> : null}
                {item.regularization_status ? <View style={{ marginTop: 6 }}><StatusBadge status={item.regularization_status} /></View> : null}
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <StatusBadge status={item.status} />
                {item.outside_office_any ? <Text style={styles.geoFlag}>Outside office</Text> : null}
              </View>
            </TouchableOpacity>
          )}
        />
      )}

      <MonthPicker visible={picker} year={cal.year} month={cal.month} onClose={() => setPicker(false)}
        onPick={(m, y) => { cal.setMonthYear(m, y); setPicker(false); }} allowFuture />

      <DayDetailModal
        visible={!!dayOpen}
        date={dayOpen}
        record={dayInfo?.record}
        holidayName={dayInfo?.holiday?.name}
        leave={dayInfo?.leave}
        onClose={() => setDayOpen(null)}
        canRegularize={dayOpen ? canRequestRegularization(dayInfo?.record, dayOpen, dayInfo?.holiday, dayInfo?.leave) : false}
        onRegularize={() => { setRegDate(dayOpen); setDayOpen(null); }}
        canApplyLeave={canApplyLeave}
        onApplyLeave={() => { setLeaveDate(dayOpen); setDayOpen(null); }}
      />
      <RegularizeModal visible={!!regDate} record={regDate ? { work_date: regDate } : null}
        onClose={() => setRegDate(null)} onDone={() => { setRegDate(null); cal.load(); }} />
      <ApplyLeaveModal visible={!!leaveDate} date={leaveDate}
        onClose={() => setLeaveDate(null)} onDone={() => { setLeaveDate(null); cal.load(); }} />
    </View>
  );
}

function Legend({ label, bg, color }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendSwatch, { backgroundColor: bg }]} />
      <Text style={[styles.legendText, { color }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  monthRow: { flexDirection: "row", alignItems: "center", justifyContent: "flex-start", paddingLeft: 6, paddingTop: 10, paddingBottom: 4, backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.border },
  exportPos: { marginLeft: "auto", marginRight: 12 },
  monthBtn: { paddingHorizontal: 18, paddingVertical: 6 },
  monthBtnText: { fontSize: 20, color: colors.navy, fontWeight: "700" },
  monthText: { fontSize: 15, fontWeight: "700", color: colors.text, minWidth: 128, textAlign: "center" },
  toggleRow: { flexDirection: "row", alignItems: "center", backgroundColor: colors.white, paddingHorizontal: 16, paddingBottom: 10, gap: 8 },
  toggleBtn: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 8, backgroundColor: colors.bg },
  toggleBtnActive: { backgroundColor: colors.navy },
  toggleText: { fontSize: 12.5, fontWeight: "600", color: colors.textMuted },
  toggleTextActive: { color: colors.white },
  hint: { flex: 1, textAlign: "right", fontSize: 11, color: colors.textMuted },
  error: { color: colors.danger, textAlign: "center", padding: 10, fontSize: 13 },
  row: { flexDirection: "row", backgroundColor: colors.white, borderRadius: 12, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: colors.border, alignItems: "center" },
  date: { fontSize: 14.5, fontWeight: "700", color: colors.text },
  times: { fontSize: 12.5, color: colors.textMuted, marginTop: 3 },
  reentryTag: { fontSize: 11.5, color: colors.orangeDark, fontWeight: "700", marginTop: 4 },
  geoFlag: { fontSize: 10.5, color: colors.danger, marginTop: 4, fontWeight: "600" },
  empty: { textAlign: "center", color: colors.textMuted, marginTop: 40, fontSize: 13.5 },
  dotHint: { fontSize: 11, color: colors.textMuted, marginTop: 10 },
  legend: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 14 },
  legendItem: { flexDirection: "row", alignItems: "center" },
  legendSwatch: { width: 12, height: 12, borderRadius: 4, marginRight: 5 },
  legendText: { fontSize: 11 },
});
