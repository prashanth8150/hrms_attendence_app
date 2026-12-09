import { useCallback, useState } from "react";
import { View, Text, TextInput, StyleSheet, Alert, Switch, ScrollView } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import client from "../api/client";
import { useAuth } from "../context/AuthContext";
import { Card, CardTitle } from "../components/Card";
import Button from "../components/Button";
import { ROLE_LABELS, APPROVER_ROLES, OFFICE_ADMIN_ROLES, ROLES } from "../config/roles";
import { colors } from "../config/theme";

export default function ProfileScreen({ navigation }) {
  const { user, roleLabel, logout } = useAuth();
  const canManageOffices = APPROVER_ROLES.includes(user?.role); // policy switch + can open the office list
  const isSuperAdmin = OFFICE_ADMIN_ROLES.includes(user?.role);
  const canManageNotifications = [ROLES.MANAGER, ROLES.SUPER_ADMIN].includes(user?.role);
  const [selfieRequired, setSelfieRequired] = useState(false);
  const [policyBusy, setPolicyBusy] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);

  useFocusEffect(useCallback(() => {
    if (canManageOffices) client.get("/attendance/policy").then(({ data }) => setSelfieRequired(!!data.selfie_required)).catch(() => {});
  }, [canManageOffices]));

  const savePolicy = async (next) => {
    setPolicyBusy(true);
    try {
      const { data } = await client.put("/attendance/policy", { selfie_required: next });
      setSelfieRequired(data.selfie_required);
    } catch (err) {
      Alert.alert("Could not update", err?.response?.data?.message || "Please try again.");
    } finally {
      setPolicyBusy(false);
    }
  };

  const toggleSelfie = (next) => {
    if (!next) return savePolicy(false);
    Alert.alert(
      "Require selfie for everyone?",
      "From now on every clock-in and clock-out must include a selfie, for all employees. Anyone without camera access won't be able to punch.",
      [{ text: "Cancel", style: "cancel" }, { text: "Turn on", onPress: () => savePolicy(true) }]
    );
  };

  const changePassword = async () => {
    if (!currentPassword || !newPassword || !confirmPassword) {
      Alert.alert("Missing fields", "Enter your current password and fill in both new password fields.");
      return;
    }
    if (newPassword.length < 8) {
      Alert.alert("Password too short", "Your new password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert("Passwords don't match", "The new password and confirmation must match.");
      return;
    }

    setPasswordBusy(true);
    try {
      const { data } = await client.post("/auth/change-password", {
        current_password: currentPassword,
        new_password: newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      Alert.alert("Password changed", data.message || "Your password was updated successfully.");
    } catch (err) {
      Alert.alert("Could not change password", err?.response?.data?.message || "Please try again.");
    } finally {
      setPasswordBusy(false);
    }
  };

  const confirmLogout = () => {
    Alert.alert("Log out", "Are you sure you want to log out?", [
      { text: "Cancel", style: "cancel" },
      { text: "Log out", style: "destructive", onPress: logout },
    ]);
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Card>
        <View style={styles.avatar}><Text style={styles.avatarText}>{(user?.full_name || "?").slice(0, 1)}</Text></View>
        <Text style={styles.name}>{user?.full_name}</Text>
        <Text style={styles.sub}>{roleLabel || ROLE_LABELS[user?.role] || user?.role}</Text>
      </Card>

      <Card>
        <CardTitle subtitle="Enter your current password, then choose a new password.">Change Password</CardTitle>
        <PasswordField
          label="Current password"
          value={currentPassword}
          onChangeText={setCurrentPassword}
          placeholder="Enter current password"
          contentType="password"
        />
        <PasswordField
          label="New password"
          value={newPassword}
          onChangeText={setNewPassword}
          placeholder="At least 8 characters"
        />
        <PasswordField
          label="Confirm new password"
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          placeholder="Re-enter new password"
          onSubmitEditing={changePassword}
        />
        <Button
          title={passwordBusy ? "Updating..." : "Change Password"}
          onPress={changePassword}
          loading={passwordBusy}
          disabled={passwordBusy}
          style={{ marginTop: 14 }}
        />
      </Card>

      <Card>
        <CardTitle>Details</CardTitle>
        <Row label="Employee Code" value={user?.employee_code} />
        <Row label="Email" value={user?.email} />
        <Row label="Department" value={user?.department || "—"} />
        <Row label="Designation" value={user?.designation || "—"} />
      </Card>

      {canManageOffices && (
        <Card>
          <CardTitle subtitle="Applies to everyone who clocks in/out. Off by default.">Attendance Policy</CardTitle>
          <View style={styles.policyRow}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={styles.policyLabel}>Require selfie at clock-in / clock-out</Text>
              <Text style={styles.policyHint}>{selfieRequired ? "ON — mandatory for every punch" : "OFF — selfie not needed"}</Text>
            </View>
            <Switch value={selfieRequired} onValueChange={toggleSelfie} disabled={policyBusy} trackColor={{ true: colors.orange }} />
          </View>
        </Card>
      )}
      {canManageOffices && (
        <Button title={isSuperAdmin ? "Manage Office Locations" : "View Office Locations"} variant="outline" onPress={() => navigation.navigate("OfficeLocations")} style={{ marginBottom: 12 }} />
      )}
      {canManageNotifications && (
        <Button title="Notification Settings" variant="outline" onPress={() => navigation.navigate("NotificationSettings")} style={{ marginBottom: 12 }} />
      )}
      <Button title="Log Out" variant="danger" onPress={confirmLogout} />
    </ScrollView>
  );
}

function PasswordField({ label, value, onChangeText, placeholder, onSubmitEditing, contentType = "newPassword" }) {
  return (
    <View style={styles.passwordField}>
      <Text style={styles.passwordLabel}>{label}</Text>
      <TextInput
        style={styles.passwordInput}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        textContentType={contentType}
        onSubmitEditing={onSubmitEditing}
        returnKeyType={onSubmitEditing ? "done" : "next"}
      />
    </View>
  );
}

function Row({ label, value }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 32 },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.orange, alignItems: "center", justifyContent: "center", marginBottom: 10 },
  avatarText: { color: colors.white, fontSize: 22, fontWeight: "800" },
  name: { fontSize: 17, fontWeight: "800", color: colors.text },
  sub: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  row: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border },
  policyRow: { flexDirection: "row", alignItems: "center" },
  policyLabel: { fontSize: 14, fontWeight: "600", color: colors.text },
  policyHint: { fontSize: 12, color: colors.textMuted, marginTop: 3 },
  rowLabel: { fontSize: 13, color: colors.textMuted },
  rowValue: { fontSize: 13, color: colors.text, fontWeight: "600" },
  passwordField: { marginBottom: 10 },
  passwordLabel: { fontSize: 13, fontWeight: "600", color: colors.text, marginBottom: 6 },
  passwordInput: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: colors.text },
});
