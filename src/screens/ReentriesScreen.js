import { useCallback, useState } from "react";
import { View, Text, StyleSheet, FlatList, TouchableOpacity, RefreshControl, ScrollView } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import client from "../api/client";
import ExportButton from "../components/ExportButton";
import { fmtTime, fmtMinutes, localDateStr, dateFromStr } from "../utils/datetime";
import { colors } from "../config/theme";

const RANGES = [
  { key: 1, label: "Today" },
  { key: 7, label: "Last 7 days" },
  { key: 30, label: "Last 30 days" },
];

// The manager's exceptions report: every time someone on their team checked in AGAIN
// after checking out, with the reason they gave.
export default function ReentriesScreen({ navigation }) {
  const [days, setDays] = useState(7);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const to = new Date();
      const from = new Date(); from.setDate(from.getDate() - (days - 1));
      const { data: d } = await client.get("/attendance/team/reentries", { params: { from: localDateStr(from), to: localDateStr(to) } });
      setData(d);
    } catch (err) {
      setError(err?.response?.data?.message || "Could not load the report.");
    } finally {
      setLoading(false);
    }
  }, [days]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const rangeTo = localDateStr();
  const rangeFrom = (() => { const d = new Date(); d.setDate(d.getDate() - (days - 1)); return localDateStr(d); })();

  return (
    <View style={styles.screen}>
      <View style={styles.rangeRow}>
        {RANGES.map((r) => (
          <TouchableOpacity key={r.key} style={[styles.range, days === r.key && styles.rangeActive]} onPress={() => setDays(r.key)}>
            <Text style={[styles.rangeText, days === r.key && { color: colors.white }]}>{r.label}</Text>
          </TouchableOpacity>
        ))}
        <View style={{ flex: 1, alignItems: "flex-end" }}>
          <ExportButton testID="export-reentries" path="/attendance/export/reentries" params={{ from: rangeFrom, to: rangeTo }} filename={`Re_entries_${rangeFrom}_to_${rangeTo}.xlsx`} />
        </View>
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {data ? (
        <View style={styles.summary}>
          <Text style={styles.summaryMain}>
            {data.total} re-entr{data.total === 1 ? "y" : "ies"}{data.total > 0 ? ` by ${data.people_count} ${data.people_count === 1 ? "person" : "people"}` : ""}
          </Text>
          {data.by_person.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
              {data.by_person.slice(0, 6).map((p) => (
                <View key={p.user.id} style={styles.personChip}>
                  <Text style={styles.personChipText}>{p.user.full_name} · {p.count}</Text>
                </View>
              ))}
            </ScrollView>
          ) : null}
        </View>
      ) : null}

      <FlatList
        data={data?.reentries || []}
        keyExtractor={(x) => String(x.session_id)}
        contentContainerStyle={{ padding: 16 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.orange} />}
        ListEmptyComponent={!loading && data ? <Text style={styles.empty}>No one checked in again in this period.</Text> : null}
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.card} onPress={() => navigation.navigate("PersonDetail", { user: item.user, date: item.work_date, openDay: true })}>
            <View style={styles.cardTop}>
              <Text style={styles.name}>{item.user.full_name}</Text>
              <Text style={styles.date}>{dateFromStr(item.work_date).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}</Text>
            </View>
            <Text style={styles.times}>
              Out {fmtTime(item.previous_clock_out)}  →  In {fmtTime(item.clock_in)}
              {item.gap_minutes != null ? `   ·   away ${fmtMinutes(item.gap_minutes)}` : ""}
            </Text>
            <View style={styles.reasonBox}>
              <Text style={styles.reasonLabel}>REASON GIVEN</Text>
              <Text style={styles.reason}>“{item.reason || "No reason recorded"}”</Text>
            </View>
            <View style={styles.tags}>
              {item.session_no > 2 ? <Text style={styles.tag}>Session {item.session_no}</Text> : null}
              {item.outside_office ? <Text style={[styles.tag, styles.tagWarn]}>Outside office</Text> : null}
              {item.still_clocked_in ? <Text style={[styles.tag, styles.tagOk]}>Clocked in now</Text> : null}
              {item.has_selfie ? <Text style={[styles.tag, styles.tagOk]}>Selfie ✓</Text> : null}
            </View>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  rangeRow: { flexDirection: "row", backgroundColor: colors.white, padding: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  range: { paddingHorizontal: 11, paddingVertical: 7, borderRadius: 999, backgroundColor: colors.bg, marginRight: 8, borderWidth: 1, borderColor: colors.border },
  rangeActive: { backgroundColor: colors.navy, borderColor: colors.navy },
  rangeText: { fontSize: 12.5, fontWeight: "600", color: colors.text },
  error: { color: colors.danger, textAlign: "center", padding: 10, fontSize: 13 },
  summary: { backgroundColor: colors.white, paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  summaryMain: { fontSize: 16, fontWeight: "800", color: colors.text },
  personChip: { backgroundColor: colors.orangeBg, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5, marginRight: 8 },
  personChipText: { fontSize: 12, fontWeight: "700", color: colors.orangeDark },
  card: { backgroundColor: colors.white, borderRadius: 14, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: colors.border },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  name: { fontSize: 15, fontWeight: "800", color: colors.text },
  date: { fontSize: 12.5, color: colors.textMuted, fontWeight: "600" },
  times: { fontSize: 13, color: colors.textMuted, marginTop: 6 },
  reasonBox: { marginTop: 10, borderLeftWidth: 4, borderLeftColor: colors.orange, backgroundColor: colors.orangeBg, borderRadius: 10, padding: 10 },
  reasonLabel: { fontSize: 10, fontWeight: "700", color: colors.textMuted, letterSpacing: 0.6 },
  reason: { fontSize: 14.5, fontWeight: "600", color: colors.text, marginTop: 2, lineHeight: 20 },
  tags: { flexDirection: "row", flexWrap: "wrap", marginTop: 8 },
  tag: { fontSize: 11, fontWeight: "700", color: colors.textMuted, backgroundColor: colors.bg, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, marginRight: 6, overflow: "hidden" },
  tagWarn: { color: colors.danger, backgroundColor: colors.dangerBg },
  tagOk: { color: colors.green, backgroundColor: colors.greenBg },
  empty: { textAlign: "center", color: colors.textMuted, marginTop: 40, fontSize: 13.5 },
});
