import { useCallback, useState } from "react";
import { View, Text, StyleSheet, FlatList, TouchableOpacity, RefreshControl } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import client from "../api/client";
import { useAuth } from "../context/AuthContext";
import ReviewModal from "../components/ReviewModal";
import ExportButton from "../components/ExportButton";
import { colors } from "../config/theme";
import { ROLES } from "../config/roles";

export default function ApprovalsScreen() {
  const { user } = useAuth();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [target, setTarget] = useState(null);

  const load = useCallback(async () => {
    const { data } = await client.get("/attendance/regularization-requests", { params: { status: "pending" } });
    setRows(data);
    setLoading(false);
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  return (
    <View style={styles.screen}>
      <FlatList
        data={rows}
        keyExtractor={(r) => String(r.id)}
        contentContainerStyle={{ padding: 16 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.orange} />}
        ListHeaderComponent={
          <View style={styles.headRow}>
            <Text style={styles.subheading}>
              {user?.role === ROLES.MANAGER ? "Requests from your direct reports." : "Requests from everyone."}
            </Text>
            <ExportButton testID="export-requests" path="/attendance/export/regularization-requests" params={{ status: "all" }} label="All requests" filename="Regularization_Requests.xlsx" />
          </View>
        }
        ListEmptyComponent={!loading && <Text style={styles.empty}>No pending requests.</Text>}
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.row} onPress={() => setTarget(item)}>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{item.employee_name}</Text>
              <Text style={styles.meta}>{item.work_date} · {item.regularization_reason_label}</Text>
              {item.regularization_note ? <Text style={styles.note} numberOfLines={2}>{item.regularization_note}</Text> : null}
            </View>
            <Text style={styles.reviewLink}>Review ›</Text>
          </TouchableOpacity>
        )}
      />
      <ReviewModal visible={!!target} record={target} onClose={() => setTarget(null)} onDone={() => { setTarget(null); load(); }} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  headRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  subheading: { fontSize: 12.5, color: colors.textMuted, flex: 1, paddingRight: 8 },
  row: { flexDirection: "row", alignItems: "center", backgroundColor: colors.white, borderRadius: 12, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: colors.border },
  name: { fontSize: 14.5, fontWeight: "700", color: colors.text },
  meta: { fontSize: 12.5, color: colors.textMuted, marginTop: 3 },
  note: { fontSize: 12, color: colors.textMuted, marginTop: 4, fontStyle: "italic" },
  reviewLink: { fontSize: 13, color: colors.orange, fontWeight: "700" },
  empty: { textAlign: "center", color: colors.textMuted, marginTop: 40, fontSize: 13.5 },
});
