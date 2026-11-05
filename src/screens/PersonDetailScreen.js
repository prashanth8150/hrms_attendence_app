import { useCallback, useEffect, useMemo, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, RefreshControl, ScrollView } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import StatusBadge from "../components/StatusBadge";
import DayDetailModal from "../components/DayDetailModal";
import CalendarMonth from "../components/CalendarMonth";
import MonthPicker from "../components/MonthPicker";
import MonthSummary from "../components/MonthSummary";
import { Card, CardTitle } from "../components/Card";
import useCalendar from "../utils/useCalendar";
import { openInMaps } from "../utils/maps";
import { fmtTime, fmtHours, MONTH_NAMES } from "../utils/datetime";
import ManagerDayModal from "../components/ManagerDayModal";
import ExportButton from "../components/ExportButton";
import { useAuth } from "../context/AuthContext";
import { APPROVER_ROLES } from "../config/roles";
import { colors } from "../config/theme";

// A manager's complete view of one person: their calendar for any month, every
// punch with where it happened, selfies, and regularization history.
export default function PersonDetailScreen({ route }) {
  const { user, date: startDate, openDay } = route.params;
  const { user: me } = useAuth();
  // Managers (their direct reports) and HR Ops (anyone) can correct a day directly; never their own.
  const canManage = APPROVER_ROLES.includes(me?.role) && me?.id !== user.id;
  const [mgrMode, setMgrMode] = useState(null);
  const cal = useCalendar(`/attendance/team/${user.id}/calendar`);
  const [picker, setPicker] = useState(false);
  const [dayOpen, setDayOpen] = useState(null);

  // Arriving from the re-entries report: jump to that day's month and open it.
  useEffect(() => {
    if (startDate && openDay) {
      const [y, m] = startDate.split("-").map(Number);
      cal.setMonthYear(m, y);
      setDayOpen(startDate);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
      leave: leaves.find((l) => dayOpen >= l.start_date && dayOpen <= l.end_date) || null,
    };
  }, [dayOpen, records, holidays, leaves]);

  // Last known location = the most recent punch with coordinates across EVERY session in
  // this month (so a re-entry's location counts, not just the morning's).
  const punches = [];
  records.forEach((r) => (r.sessions || []).forEach((x) => {
    if (x.clock_in_lat != null) punches.push({ at: x.clock_in, lat: x.clock_in_lat, lng: x.clock_in_lng, what: "check-in", within: x.clock_in_within_geofence, date: r.work_date });
    if (x.clock_out && x.clock_out_lat != null) punches.push({ at: x.clock_out, lat: x.clock_out_lat, lng: x.clock_out_lng, what: "check-out", within: x.clock_out_within_geofence, date: r.work_date });
  }));
  const lastPoint = punches.length ? punches.reduce((a, b) => (a.at > b.at ? a : b)) : null;

  const activity = [...records].sort((a, b) => (a.work_date < b.work_date ? 1 : -1));

  return (
    <View style={styles.screen}>
      <View style={styles.monthRow}>
        <TouchableOpacity onPress={() => cal.shift(-1)} style={styles.monthBtn}><Text style={styles.monthBtnText}>‹</Text></TouchableOpacity>
        <TouchableOpacity onPress={() => setPicker(true)}><Text style={styles.monthText}>{MONTH_NAMES[cal.month - 1]} {cal.year}  ▾</Text></TouchableOpacity>
        <TouchableOpacity onPress={() => cal.shift(1)} style={styles.monthBtn} disabled={cal.isFutureMonth}>
          <Text style={[styles.monthBtnText, cal.isFutureMonth && { opacity: 0.3 }]}>›</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16 }} refreshControl={<RefreshControl refreshing={cal.loading} onRefresh={cal.load} tintColor={colors.orange} />}>
        <View style={styles.whoRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.who}>{user.full_name}</Text>
            <Text style={styles.whoSub}>{user.employee_code}{user.designation ? ` · ${user.designation}` : ""}</Text>
          </View>
          <ExportButton testID="export-person" path="/attendance/export/team" params={{ user_id: user.id, month: cal.month, year: cal.year }}
            filename={`Attendance_${user.employee_code || user.id}_${cal.year}-${String(cal.month).padStart(2, "0")}.xlsx`} />
        </View>
        {cal.error ? <Text style={styles.error}>{cal.error}</Text> : null}

        {lastPoint ? (
          <Card>
            <CardTitle subtitle={`From their ${lastPoint.what} at ${fmtTime(lastPoint.at)} on ${lastPoint.date}`}>Last known location</CardTitle>
            <Text style={styles.coords}>
              {lastPoint.lat.toFixed(5)}, {lastPoint.lng.toFixed(5)}
              {lastPoint.within === true ? "  ·  inside office" : lastPoint.within === false ? "  ·  outside office" : ""}
            </Text>
            <TouchableOpacity onPress={() => openInMaps(lastPoint.lat, lastPoint.lng)}><Text style={styles.link}>Open in Maps ›</Text></TouchableOpacity>
          </Card>
        ) : null}

        <Card><MonthSummary summary={data?.summary} /></Card>
        <Card>
          <CalendarMonth year={cal.year} month={cal.month} records={records} holidays={holidays} leaves={leaves} onDayPress={setDayOpen} />
          <Text style={styles.hint}>Tap a day for the full check-in / check-out detail. Red dot = punched outside the office.</Text>
        </Card>

        <Text style={styles.sectionTitle}>All activity this month</Text>
        {activity.length === 0 ? <Text style={styles.empty}>No attendance activity this month.</Text> : null}
        {activity.map((r) => (
          <TouchableOpacity key={r.id} style={styles.row} onPress={() => setDayOpen(r.work_date)}>
            <View style={{ flex: 1 }}>
              <Text style={styles.date}>{r.work_date}</Text>
              <Text style={styles.times}>{fmtTime(r.clock_in)} – {r.currently_clocked_in ? "now" : fmtTime(r.clock_out)}{r.total_hours ? `  ·  ${fmtHours(r.total_hours)} worked` : ""}</Text>
              {r.reentry_count > 0 ? (
                <Text style={styles.reentryTag}>
                  ↻ {r.session_count} sessions · {r.reentry_count} re-entr{r.reentry_count > 1 ? "ies" : "y"}
                  {r.sessions[r.sessions.length - 1]?.reentry_reason ? ` · “${r.sessions[r.sessions.length - 1].reentry_reason}”` : ""}
                </Text>
              ) : null}
              {r.regularization_status ? <View style={{ marginTop: 6 }}><StatusBadge status={r.regularization_status} /></View> : null}
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <StatusBadge status={r.status} />
              {r.outside_office_any ? <Text style={styles.geoFlag}>Outside office</Text> : null}
              {(r.sessions || []).some((x) => x.has_clock_in_selfie) ? <Text style={styles.selfieTag}>Selfie ✓</Text> : null}
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <MonthPicker visible={picker} year={cal.year} month={cal.month} onClose={() => setPicker(false)}
        onPick={(m, y) => { cal.setMonthYear(m, y); setPicker(false); }} />
      <DayDetailModal visible={!!dayOpen} loading={cal.loading && !data} date={dayOpen} record={dayInfo?.record} holidayName={dayInfo?.holiday?.name}
        leave={dayInfo?.leave} onClose={() => setDayOpen(null)} canRegularize={false}
        canManage={canManage} onEditTimes={() => setMgrMode("edit")} onManagerRegularize={() => setMgrMode("regularize")} />
      <ManagerDayModal visible={!!mgrMode} mode={mgrMode} user={user} date={dayOpen} record={dayInfo?.record}
        onClose={() => setMgrMode(null)} onDone={() => { setMgrMode(null); cal.load(); }} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  monthRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", paddingTop: 10, paddingBottom: 8, backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.border },
  monthBtn: { paddingHorizontal: 18, paddingVertical: 6 },
  monthBtnText: { fontSize: 20, color: colors.navy, fontWeight: "700" },
  monthText: { fontSize: 15, fontWeight: "700", color: colors.text, minWidth: 150, textAlign: "center" },
  whoRow: { flexDirection: "row", alignItems: "flex-start", marginBottom: 14 },
  who: { fontSize: 20, fontWeight: "800", color: colors.text },
  whoSub: { fontSize: 12.5, color: colors.textMuted, marginTop: 2 },
  error: { color: colors.danger, fontSize: 13, marginBottom: 10 },
  coords: { fontSize: 13.5, color: colors.text },
  link: { fontSize: 13, color: colors.orange, fontWeight: "700", marginTop: 6 },
  hint: { fontSize: 11, color: colors.textMuted, marginTop: 12 },
  sectionTitle: { fontSize: 14, fontWeight: "800", color: colors.text, marginTop: 6, marginBottom: 10 },
  row: { flexDirection: "row", backgroundColor: colors.white, borderRadius: 12, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: colors.border, alignItems: "center" },
  date: { fontSize: 14.5, fontWeight: "700", color: colors.text },
  times: { fontSize: 12.5, color: colors.textMuted, marginTop: 3 },
  geoFlag: { fontSize: 10.5, color: colors.danger, marginTop: 4, fontWeight: "600" },
  reentryTag: { fontSize: 12, color: colors.orangeDark, fontWeight: "700", marginTop: 5, maxWidth: 230 },
  selfieTag: { fontSize: 10.5, color: colors.green, marginTop: 4, fontWeight: "600" },
  empty: { color: colors.textMuted, fontSize: 13, marginBottom: 14 },
});
