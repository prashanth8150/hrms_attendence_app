import { useCallback, useState } from "react";
import { View, Text, StyleSheet, FlatList, TextInput, Alert, RefreshControl } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import client from "../api/client";
import { getCurrentLocation } from "../utils/location";
import { Card, CardTitle } from "../components/Card";
import Button from "../components/Button";
import Banner from "../components/Banner";
import { useAuth } from "../context/AuthContext";
import { OFFICE_ADMIN_ROLES } from "../config/roles";
import { colors } from "../config/theme";

export default function OfficeLocationsScreen() {
  const { user } = useAuth();
  const canEdit = OFFICE_ADMIN_ROLES.includes(user?.role); // geofences are a Super Admin job
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [radius, setRadius] = useState("200");
  const [coords, setCoords] = useState(null);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const { data } = await client.get("/attendance/office-locations", { params: { active_only: "false" } });
    setLocations(data);
    setLoading(false);
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const useMyLocation = async () => {
    setLocating(true); setError("");
    const loc = await getCurrentLocation();
    setLocating(false);
    if (!loc) { setError("Could not get your current location — check location permission."); return; }
    setCoords(loc);
  };

  const save = async () => {
    if (!name.trim() || !coords) { setError("Enter a name and set a location first."); return; }
    setSaving(true); setError("");
    try {
      await client.post("/attendance/office-locations", {
        name: name.trim(), latitude: coords.latitude, longitude: coords.longitude, radius_meters: Number(radius) || 200,
      });
      setName(""); setCoords(null); setRadius("200");
      load();
    } catch (err) {
      setError(err?.response?.data?.message || "Could not add this office location.");
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (loc) => {
    await client.put(`/attendance/office-locations/${loc.id}`, { is_active: !loc.is_active });
    load();
  };

  const remove = (loc) => {
    Alert.alert("Remove office", `Remove "${loc.name}"?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: async () => { await client.delete(`/attendance/office-locations/${loc.id}`); load(); } },
    ]);
  };

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={{ padding: 16 }}
      data={locations}
      keyExtractor={(l) => String(l.id)}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.orange} />}
      ListHeaderComponent={
        !canEdit ? (
          <Card>
            <CardTitle subtitle="Only a Super Admin can add or change office locations. Everyone must clock in and out from within an active office radius.">
              Office Locations
            </CardTitle>
          </Card>
        ) : (
        <Card>
          <CardTitle subtitle="Everyone must clock in and out from within an active office radius. Add at least one active office location to enable punches.">
            Add an Office Location
          </CardTitle>
          <Text style={styles.label}>Name</Text>
          <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="e.g. Bengaluru HQ" placeholderTextColor={colors.textMuted} />
          <Text style={styles.label}>Radius (meters)</Text>
          <TextInput style={styles.input} value={radius} onChangeText={setRadius} keyboardType="number-pad" />
          <Button
            title={locating ? "Getting location..." : coords ? `Location set (${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)})` : "Use My Current Location"}
            variant="outline"
            loading={locating}
            onPress={useMyLocation}
            style={{ marginTop: 10 }}
          />
          <Text style={styles.hint}>Stand at the office location, then tap this.</Text>
          {error ? <Banner variant="error">{error}</Banner> : null}
          <Button title={saving ? "Saving..." : "Add Office"} onPress={save} loading={saving} style={{ marginTop: 10 }} />
          <CardTitle>Offices</CardTitle>
        </Card>
        )
      }
      ListEmptyComponent={!loading && <Text style={styles.empty}>No office locations set yet.</Text>}
      renderItem={({ item }) => (
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{item.name} {!item.is_active && <Text style={styles.inactive}>(inactive)</Text>}</Text>
            <Text style={styles.meta}>{item.latitude.toFixed(4)}, {item.longitude.toFixed(4)} · {item.radius_meters}m radius</Text>
          </View>
          {canEdit ? (
            <>
              <Button title={item.is_active ? "Retire" : "Reactivate"} variant="outline" onPress={() => toggleActive(item)} style={{ marginRight: 8 }} />
              <Button title="Remove" variant="danger" onPress={() => remove(item)} />
            </>
          ) : null}
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  label: { fontSize: 13, fontWeight: "600", color: colors.text, marginBottom: 6, marginTop: 10 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: colors.text },
  hint: { fontSize: 11, color: colors.textMuted, marginTop: 5 },
  row: { flexDirection: "row", alignItems: "center", backgroundColor: colors.white, borderRadius: 12, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: colors.border },
  name: { fontSize: 14.5, fontWeight: "700", color: colors.text },
  inactive: { fontSize: 12, color: colors.textMuted, fontWeight: "400" },
  meta: { fontSize: 12, color: colors.textMuted, marginTop: 3 },
  empty: { textAlign: "center", color: colors.textMuted, marginTop: 10, fontSize: 13.5 },
});
