import { useState } from "react";
import { View, Text, TextInput, StyleSheet, KeyboardAvoidingView, Platform } from "react-native";
import { useAuth } from "../context/AuthContext";
import Button from "../components/Button";
import Banner from "../components/Banner";
import { colors } from "../config/theme";

export default function LoginScreen() {
  const { login, error } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    setSubmitting(true);
    await login(email.trim().toLowerCase(), password);
    setSubmitting(false);
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={styles.header}>
        <Text style={styles.brand}>AnametaIOT HRMS</Text>
        <Text style={styles.brandSub}>Attendance</Text>
      </View>

      <View style={styles.form}>
        <Text style={styles.label}>Email</Text>
        <TextInput
          style={styles.input}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          placeholder="you@company.com"
          placeholderTextColor={colors.textMuted}
        />
        <Text style={styles.label}>Password</Text>
        <TextInput
          style={styles.input}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          placeholder="••••••••"
          placeholderTextColor={colors.textMuted}
        />
        {error ? <Banner variant="error">{error}</Banner> : null}
        <Button title={submitting ? "Signing in..." : "Sign In"} onPress={submit} loading={submitting} disabled={!email || !password} style={{ marginTop: 8 }} />
      </View>

      <Text style={styles.footer}>Powered by +veGroww</Text>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.navy, justifyContent: "center", paddingHorizontal: 28 },
  header: { alignItems: "center", marginBottom: 40 },
  brand: { fontSize: 24, fontWeight: "800", color: colors.white },
  brandSub: { fontSize: 14, color: "#c7d3ec", marginTop: 4 },
  form: { backgroundColor: colors.white, borderRadius: 16, padding: 22 },
  label: { fontSize: 13, fontWeight: "600", color: colors.text, marginBottom: 6, marginTop: 12 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: colors.text },
  footer: { textAlign: "center", color: "#9aabcf", fontSize: 12, marginTop: 30 },
});
