import { useCallback, useState } from "react";
import { Alert, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import client from "../api/client";
import { Card, CardTitle } from "../components/Card";
import Button from "../components/Button";
import { useAuth } from "../context/AuthContext";
import { ROLES } from "../config/roles";
import { colors } from "../config/theme";

const BOOLEAN_FIELDS = [
  ["regularization_enabled", "Regularization requests and decisions"],
  ["leave_enabled", "Leave requests and decisions"],
  ["attendance_updates_enabled", "Attendance corrections and office restrictions"],
  ["business_alerts_enabled", "Insurance and vendor expiry alerts"],
];
const REMINDERS = [
  ["clock_in_reminder_enabled", "clock_in_reminder_time", "Clock-in reminder"],
  ["manager_missing_alert_enabled", "manager_missing_alert_time", "Missing-attendance alert for managers"],
  ["clock_out_reminder_enabled", "clock_out_reminder_time", "Clock-out reminder"],
];

export default function NotificationSettingsScreen() {
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState("");
  const { user } = useAuth();
  const canManageNotifications = [ROLES.MANAGER, ROLES.SUPER_ADMIN].includes(user?.role);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const { data } = await client.get("/notifications/settings");
      setSettings(data);
    } catch (err) {
      const status = err?.response?.status;
      const message = status === 404
        ? "The live backend does not have this notification settings endpoint yet. The latest backend must be deployed."
        : status === 403
          ? "Only Managers and Super Admins can manage notification settings."
          : err?.response?.data?.message || "Please try again.";
      setLoadError(message);
      Alert.alert("Could not load settings", message);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    if (canManageNotifications) loadSettings();
  }, [canManageNotifications, loadSettings]));

  const updateSetting = (field, value) => {
    setSettings((current) => ({ ...current, [field]: value }));
  };

  const saveSettings = async () => {
    for (const [, timeField, label] of REMINDERS) {
      if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(settings[timeField] || "")) {
        Alert.alert("Invalid reminder time", `${label} must use 24-hour HH:MM format.`);
        return;
      }
    }
    setSaving(true);
    try {
      const { data } = await client.put("/notifications/settings", settings);
      setSettings(data);
      Alert.alert("Settings saved", "Notification preferences apply company-wide.");
    } catch (err) {
      Alert.alert("Could not save settings", err?.response?.data?.message || "Please try again.");
    } finally {
      setSaving(false);
    }
  };

  if (!settings) {
    return (
      <View style={styles.center}>
        <Text style={styles.hint}>
          {!canManageNotifications
            ? "Only Managers and Super Admins can manage notification settings."
            : loading
              ? "Loading notification settings..."
              : loadError || "Notification settings are unavailable."}
        </Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Card>
        <CardTitle subtitle="Changes apply to the whole company. Reminder times use the company timezone.">Notification Services</CardTitle>
        {BOOLEAN_FIELDS.map(([field, label]) => (
          <SettingSwitch key={field} label={label} value={settings[field]} onValueChange={(value) => updateSetting(field, value)} />
        ))}
      </Card>
      <Card>
        <CardTitle subtitle="The scheduler checks these times and sends each reminder at most once per day.">Attendance Reminders</CardTitle>
        {REMINDERS.map(([enabledField, timeField, label]) => (
          <View key={enabledField} style={styles.reminder}>
            <SettingSwitch label={label} value={settings[enabledField]} onValueChange={(value) => updateSetting(enabledField, value)} />
            <View style={styles.timeRow}>
              <Text style={styles.timeLabel}>Time</Text>
              <TextInput
                accessibilityLabel={`${label} time`}
                style={styles.timeInput}
                value={settings[timeField]}
                onChangeText={(value) => updateSetting(timeField, value)}
                placeholder="HH:MM"
                placeholderTextColor={colors.textMuted}
                keyboardType="numbers-and-punctuation"
                maxLength={5}
              />
            </View>
          </View>
        ))}
      </Card>
      <Button title={saving ? "Saving..." : "Save Settings"} onPress={saveSettings} loading={saving} disabled={loading || saving} />
    </ScrollView>
  );
}

function SettingSwitch({ label, value, onValueChange }) {
  return (
    <View style={styles.settingRow}>
      <Text style={styles.label}>{label}</Text>
      <Switch value={!!value} onValueChange={onValueChange} trackColor={{ true: colors.orange }} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 32 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg, padding: 24 },
  hint: { color: colors.textMuted, fontSize: 14, textAlign: "center" },
  settingRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 9 },
  label: { color: colors.text, fontSize: 14, flex: 1, paddingRight: 12 },
  reminder: { paddingBottom: 8, marginBottom: 8, borderBottomWidth: 1, borderBottomColor: colors.border },
  timeRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingLeft: 8, marginTop: 2 },
  timeLabel: { color: colors.textMuted, fontSize: 13 },
  timeInput: { minWidth: 90, borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 7, color: colors.text, textAlign: "center" },
});
