import { useCallback, useState } from "react";
import { View, Text, StyleSheet, FlatList, RefreshControl } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import client from "../api/client";
import ExportButton from "../components/ExportButton";
import { colors } from "../config/theme";
import { localDateStr, dateFromStr } from "../utils/datetime";

export default function HolidaysScreen() {
  const [year] = useState(new Date().getFullYear());
  const [holidays, setHolidays] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const { data } = await client.get("/attendance/holidays", { params: { year } });
    setHolidays(data);
    setLoading(false);
  }, [year]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const upcoming = holidays.filter((h) => h.holiday_date >= localDateStr());
  const past = holidays.filter((h) => h.holiday_date < localDateStr());

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={{ padding: 16 }}
      data={[...upcoming, ...past]}
      keyExtractor={(h) => String(h.id)}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.orange} />}
      ListHeaderComponent={
        <View style={styles.headRow}>
          <Text style={styles.heading}>Holiday Calendar — {year}</Text>
          <ExportButton testID="export-holidays" path="/attendance/export/holidays" params={{ year }} filename={`Holidays_${year}.xlsx`} />
        </View>}
      ListEmptyComponent={!loading && <Text style={styles.empty}>No holidays set for {year} yet.</Text>}
      renderItem={({ item }) => (
        <View style={styles.row}>
          <View style={styles.dateBox}>
            <Text style={styles.dateDay}>{item.holiday_date.slice(8, 10)}</Text>
            <Text style={styles.dateMonth}>{dateFromStr(item.holiday_date).toLocaleDateString("en-IN", { month: "short" })}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{item.name}</Text>
            {item.description ? <Text style={styles.desc}>{item.description}</Text> : null}
          </View>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  headRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 },
  heading: { fontSize: 18, fontWeight: "800", color: colors.text },
  row: { flexDirection: "row", backgroundColor: colors.white, borderRadius: 12, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: colors.border, alignItems: "center" },
  dateBox: { width: 50, height: 50, borderRadius: 10, backgroundColor: colors.orangeBg, alignItems: "center", justifyContent: "center", marginRight: 14 },
  dateDay: { fontSize: 16, fontWeight: "800", color: colors.orangeDark },
  dateMonth: { fontSize: 11, fontWeight: "600", color: colors.orangeDark, textTransform: "uppercase" },
  name: { fontSize: 14.5, fontWeight: "700", color: colors.text },
  desc: { fontSize: 12.5, color: colors.textMuted, marginTop: 2 },
  empty: { textAlign: "center", color: colors.textMuted, marginTop: 40, fontSize: 13.5 },
});
