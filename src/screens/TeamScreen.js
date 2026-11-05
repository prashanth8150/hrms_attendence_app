import { useCallback, useMemo, useState } from "react";
import { View, Text, StyleSheet, FlatList, TouchableOpacity, RefreshControl, ScrollView } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import client from "../api/client";
import StatusBadge from "../components/StatusBadge";
import ExportButton from "../components/ExportButton";
import { openInMaps } from "../utils/maps";
import { fmtTime, localDateStr, dateFromStr, fmtHours } from "../utils/datetime";
import { colors } from "../config/theme";

const FILTERS = [
  { key: "all", label: "Everyone" },
  { key: "not_in", label: "Not in yet" },
  { key: "in_now", label: "Clocked in now" },
  { key: "reentry", label: "Re-entries" },
  { key: "outside", label: "Outside office" },
  { key: "leave", label: "On leave" },
];

function Chip({ label, value, color }) {
  return (
    <View style={styles.chip}>
      <Text style={[styles.chipValue, color ? { color } : null]}>{value}</Text>
      <Text style={styles.chipLabel}>{label}</Text>
    </View>
  );
}

// The manager's live picture of the team for a day: everyone in scope (including people
// who haven't punched in), where each person last punched, and who's outside the office.
export default function TeamScreen({ navigation }) {
  const [date, setDate] = useState(localDateStr());
  const [data, setData] = useState(null);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const { data: d } = await client.get("/attendance/team/overview", { params: { date } });
      setData(d);
    } catch (err) {
      setError(err?.response?.data?.message || "Could not load the team.");
    } finally {
      setLoading(false);
    }
  }, [date]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const shiftDay = (delta) => {
    const d = dateFromStr(date);
    d.setDate(d.getDate() + delta);
    setDate(localDateStr(d));
  };
  const isToday = date >= localDateStr();

  const rows = useMemo(() => {
    const people = data?.people || [];
    return people.filter((p) => {
      if (filter === "not_in") return p.status === "not_clocked_in" || p.status === "absent";
      if (filter === "in_now") return p.clocked_in_now;
      if (filter === "outside") return p.outside_office;
      if (filter === "reentry") return p.reentry_count > 0;
      if (filter === "leave") return p.status === "on_leave";
      return true;
    });
  }, [data, filter]);

  const s = data?.summary;
  return (
    <View style={styles.screen}>
      <View style={styles.dateRow}>
        <TouchableOpacity onPress={() => shiftDay(-1)} style={styles.dateBtn}><Text style={styles.dateBtnText}>‹</Text></TouchableOpacity>
        <Text style={styles.dateText}>{dateFromStr(date).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</Text>
        <TouchableOpacity onPress={() => shiftDay(1)} style={styles.dateBtn} disabled={isToday}>
          <Text style={[styles.dateBtnText, isToday && { opacity: 0.3 }]}>›</Text>
        </TouchableOpacity>
        <ExportButton testID="export-team-day" style={styles.exportPos} path="/attendance/export/team-day" params={{ date }} filename={`Team_Attendance_${date}.xlsx`} />
      </View>

      <TouchableOpacity style={styles.reportBar} onPress={() => navigation.navigate("Reentries")}>
        <Text style={styles.reportBarText}>↻ Re-entries report — who checked in again, and why</Text>
        <Text style={styles.reportBarArrow}>›</Text>
      </TouchableOpacity>

      {data?.is_holiday ? <Text style={styles.holiday}>Holiday · {data.holiday_name}</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}

      {s ? (
        <View style={styles.chips}>
          <Chip label="Present" value={s.present} color={colors.green} />
          <Chip label="Not in" value={s.not_clocked_in + s.absent} color={colors.danger} />
          <Chip label="On leave" value={s.on_leave} color={colors.blue} />
          <Chip label="Outside" value={s.outside_office} color={colors.orange} />
          <Chip label="Re-entries" value={s.reentries} color={colors.orangeDark} />
        </View>
      ) : null}

      <View style={{ height: 44 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 12, alignItems: "center" }}>
          {FILTERS.map((f) => (
            <TouchableOpacity key={f.key} style={[styles.filter, filter === f.key && styles.filterActive]} onPress={() => setFilter(f.key)}>
              <Text style={[styles.filterText, filter === f.key && { color: colors.white }]}>{f.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <FlatList
        data={rows}
        keyExtractor={(p) => String(p.user.id)}
        contentContainerStyle={{ padding: 16, paddingTop: 8 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.orange} />}
        ListEmptyComponent={!loading && <Text style={styles.empty}>{data ? "No one matches this filter." : ""}</Text>}
        renderItem={({ item }) => {
          const rec = item.record;
          const loc = item.last_known_location;
          return (
            <TouchableOpacity style={styles.row} onPress={() => navigation.navigate("PersonDetail", { user: item.user, date })}>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{item.user.full_name}</Text>
                <Text style={styles.meta}>
                  {rec?.clock_in ? `${fmtTime(rec.clock_in)} – ${item.clocked_in_now ? "now" : fmtTime(rec.clock_out)}${rec.total_hours ? `  ·  ${fmtHours(rec.total_hours)} worked` : ""}` : item.user.designation || "—"}
                </Text>
                {item.clocked_in_now ? <Text style={styles.live}>● Clocked in now</Text> : null}
                {item.reentry_count > 0 ? (
                  <View style={styles.reentryBox}>
                    <Text style={styles.reentryHead}>
                      ↻ {item.session_count} sessions · checked in again {fmtTime(item.latest_reentry?.at)}
                    </Text>
                    <Text style={styles.reentryReason} numberOfLines={2}>“{item.latest_reentry?.reason || "No reason recorded"}”</Text>
                  </View>
                ) : null}
                {loc ? (
                  <TouchableOpacity onPress={() => openInMaps(loc.latitude, loc.longitude)}>
                    <Text style={styles.loc}>
                      📍 Last punch {fmtTime(loc.as_of)} ({loc.source === "clock_out" ? "out" : "in"}) · Open map ›
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <StatusBadge status={item.status} />
                {item.outside_office ? <Text style={styles.geoFlag}>Outside office</Text> : null}
                {rec?.regularization_status === "pending" ? <Text style={styles.pending}>Request pending</Text> : null}
              </View>
            </TouchableOpacity>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  dateRow: { flexDirection: "row", alignItems: "center", justifyContent: "flex-start", paddingLeft: 6, paddingTop: 10, paddingBottom: 6, backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.border },
  exportPos: { marginLeft: "auto", marginRight: 12 },
  dateBtn: { paddingHorizontal: 18, paddingVertical: 6 },
  dateBtnText: { fontSize: 20, color: colors.navy, fontWeight: "700" },
  dateText: { fontSize: 15, fontWeight: "700", color: colors.text, minWidth: 150, textAlign: "center" },
  holiday: { textAlign: "center", backgroundColor: "#efe6ff", color: "#6a3fc9", fontWeight: "600", fontSize: 12.5, paddingVertical: 6 },
  error: { color: colors.danger, textAlign: "center", padding: 10, fontSize: 13 },
  chips: { flexDirection: "row", backgroundColor: colors.white, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border },
  chip: { flex: 1, alignItems: "center" },
  reportBar: { flexDirection: "row", alignItems: "center", backgroundColor: colors.orangeBg, paddingHorizontal: 16, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: colors.orangeBg100 },
  reportBarText: { flex: 1, fontSize: 12.5, fontWeight: "700", color: colors.orangeDark },
  reportBarArrow: { fontSize: 18, color: colors.orangeDark, fontWeight: "700" },
  reentryBox: { marginTop: 8, borderLeftWidth: 3, borderLeftColor: colors.orange, backgroundColor: colors.orangeBg, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 7 },
  reentryHead: { fontSize: 11.5, fontWeight: "800", color: colors.orangeDark },
  reentryReason: { fontSize: 13, color: colors.text, fontWeight: "600", marginTop: 2 },
  chipValue: { fontSize: 19, fontWeight: "800", color: colors.text },
  chipLabel: { fontSize: 10.5, color: colors.textMuted, textTransform: "uppercase", letterSpacing: 0.3, marginTop: 2 },
  filter: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, marginRight: 8 },
  filterActive: { backgroundColor: colors.navy, borderColor: colors.navy },
  filterText: { fontSize: 12.5, fontWeight: "600", color: colors.text },
  row: { flexDirection: "row", alignItems: "center", backgroundColor: colors.white, borderRadius: 12, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: colors.border },
  name: { fontSize: 14.5, fontWeight: "700", color: colors.text },
  meta: { fontSize: 12.5, color: colors.textMuted, marginTop: 3 },
  live: { fontSize: 12, color: colors.green, fontWeight: "700", marginTop: 4 },
  loc: { fontSize: 12, color: colors.blue, marginTop: 5 },
  geoFlag: { fontSize: 10.5, color: colors.danger, marginTop: 4, fontWeight: "600" },
  pending: { fontSize: 10.5, color: colors.orangeDark, marginTop: 4, fontWeight: "600" },
  empty: { textAlign: "center", color: colors.textMuted, marginTop: 40, fontSize: 13.5 },
});
