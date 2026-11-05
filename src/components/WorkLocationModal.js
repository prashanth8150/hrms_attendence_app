import { useEffect, useState } from "react";
import { ActivityIndicator, Modal, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import client from "../api/client";
import { getCurrentLocation } from "../utils/location";
import { openInMaps } from "../utils/maps";
import Button from "./Button";
import Banner from "./Banner";
import { colors } from "../config/theme";

function getLocationChoices(locations) {
  const isWorkFromHome = (location) => location.name.trim().toLowerCase() === "work from home";
  const office = locations.find((location) => location.is_default && !isWorkFromHome(location));
  const home = locations.find(isWorkFromHome);

  if (!office || !home) {
    throw new Error("Your manager must configure a default office and an active Work From Home option.");
  }

  return [
    { ...office, label: office.name },
    { ...home, label: home.name },
  ];
}

export default function WorkLocationModal({ visible, isReentry, onCancel, onContinue }) {
  const [choices, setChoices] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [location, setLocation] = useState(null);
  const [withinOffice, setWithinOffice] = useState(null);
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!visible) return undefined;
    let active = true;

    const loadChoices = async () => {
      setLoading(true);
      setError("");
      setChoices([]);
      setSelectedId(null);
      setLocation(null);
      setWithinOffice(null);
      setReason("");
      try {
        const currentLocation = await getCurrentLocation();
        if (!currentLocation) {
          throw new Error("Could not get your location. Allow location access and try again.");
        }

        const { data: geofence } = await client.post("/attendance/location-check", currentLocation);
        if (!active) return;
        setLocation(currentLocation);
        setWithinOffice(geofence.office_configured ? geofence.within_office : null);
        if (!geofence.office_configured) {
          throw new Error("No active office location is configured. Please contact your administrator.");
        }
        if (!geofence.within_office) {
          throw new Error("You are outside the office radius. Move inside an active office geofence to continue.");
        }

        const { data } = await client.get("/attendance/work-locations");
        const availableChoices = getLocationChoices(Array.isArray(data) ? data : []);
        if (!active) return;
        setChoices(availableChoices);
        setSelectedId(availableChoices[0].id);
      } catch (err) {
        if (active) {
          setError(err?.response?.data?.message || err?.message || "Could not verify your location. Please try again.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadChoices();
    return () => { active = false; };
  }, [visible, reloadKey]);

  const selectedChoice = choices.find((choice) => choice.id === selectedId);
  const reasonValid = !isReentry || reason.trim().length >= 3;

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onCancel}>
      <View style={styles.overlay}>
        <View style={styles.dialog}>
          <Text style={styles.title}>{isReentry ? "Check in again" : "Clock in"}</Text>
          <Text style={styles.subtitle}>We’ll check your location before showing the clock-in options.</Text>

          {loading ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator color={colors.orange} />
              <Text style={styles.loadingText}>Getting and verifying your location...</Text>
            </View>
          ) : null}

          {location ? (
            <View style={[styles.locationCard, withinOffice !== true && styles.locationCardError]}>
              <Text style={[styles.locationStatus, withinOffice === false && styles.locationStatusError]}>
                {withinOffice === true
                  ? "Your location was fetched. You are in the office."
                  : withinOffice === false
                    ? "Your location is outside the office."
                    : "Your location was fetched, but an office could not be verified."}
              </Text>
              <Text style={styles.locationDetails}>
                Your location is: {location.latitude.toFixed(5)}, {location.longitude.toFixed(5)}
                {Number.isFinite(location.accuracy) ? ` (accuracy ±${Math.round(location.accuracy)}m)` : ""}
                {" · "}
                <Text style={styles.mapLink} onPress={() => openInMaps(location.latitude, location.longitude)}>View on map</Text>
              </Text>
            </View>
          ) : null}

          {error ? <Banner variant="error">{error}</Banner> : null}
          {!loading && error ? (
            <Button title="Retry" variant="outline" onPress={() => setReloadKey((key) => key + 1)} style={{ marginTop: 12 }} />
          ) : null}

          {!loading && !error ? (
            <>
              <Text style={styles.sectionLabel}>Work location</Text>
              {choices.map((choice) => {
                const selected = choice.id === selectedId;
                return (
                  <TouchableOpacity
                    key={choice.id}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    onPress={() => setSelectedId(choice.id)}
                    style={[styles.choice, selected && styles.choiceSelected]}
                  >
                    <View style={[styles.radio, selected && styles.radioSelected]}>
                      {selected ? <View style={styles.radioDot} /> : null}
                    </View>
                    <Text style={styles.choiceLabel}>{choice.label}</Text>
                    {choice.is_default ? <Text style={styles.defaultLabel}>Default</Text> : null}
                  </TouchableOpacity>
                );
              })}

              {isReentry ? (
                <>
                  <Text style={styles.sectionLabel}>Reason for checking in again</Text>
                  <TextInput
                    value={reason}
                    onChangeText={setReason}
                    placeholder="Your manager will see this"
                    placeholderTextColor={colors.textMuted}
                    maxLength={255}
                    style={styles.reasonInput}
                  />
                </>
              ) : null}
            </>
          ) : null}

          <View style={styles.actions}>
            <Button title="Cancel" variant="outline" onPress={onCancel} style={{ flex: 1, marginRight: 8 }} />
            <Button
              title={isReentry ? "Choose location and Check In" : "Choose location and Clock In"}
              onPress={() => onContinue(selectedChoice, location, reason.trim())}
              disabled={loading || !!error || selectedId == null || !reasonValid}
              style={{ flex: 2 }}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(6,36,84,0.5)", justifyContent: "center", padding: 24 },
  dialog: { backgroundColor: colors.white, borderRadius: 16, padding: 20, elevation: 8 },
  title: { fontSize: 18, fontWeight: "800", color: colors.text },
  subtitle: { fontSize: 13, color: colors.textMuted, marginTop: 5, marginBottom: 12 },
  loadingRow: { flexDirection: "row", alignItems: "center", paddingVertical: 18 },
  loadingText: { color: colors.textMuted, fontSize: 14, marginLeft: 10 },
  locationCard: { backgroundColor: colors.greenBg, borderRadius: 8, padding: 12, marginBottom: 12 },
  locationCardError: { backgroundColor: colors.dangerBg },
  locationStatus: { color: colors.green, fontSize: 13, lineHeight: 19 },
  locationStatusError: { color: colors.danger, fontWeight: "700" },
  locationDetails: { color: colors.green, fontSize: 13, lineHeight: 19, marginTop: 3 },
  mapLink: { textDecorationLine: "underline", fontWeight: "700" },
  sectionLabel: { color: colors.textMuted, fontSize: 12, fontWeight: "700", marginBottom: 7, marginTop: 2 },
  choice: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 12, marginBottom: 8 },
  choiceSelected: { borderColor: colors.orange, backgroundColor: colors.orangeBg },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: colors.textMuted, alignItems: "center", justifyContent: "center", marginRight: 12 },
  radioSelected: { borderColor: colors.orange },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.orange },
  choiceLabel: { flex: 1, color: colors.text, fontSize: 14, fontWeight: "600" },
  defaultLabel: { color: colors.textMuted, fontSize: 11, fontWeight: "700" },
  reasonInput: { borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: colors.text, marginBottom: 2 },
  actions: { flexDirection: "row", marginTop: 12 },
});
