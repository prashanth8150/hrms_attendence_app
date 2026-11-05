import { TouchableOpacity, Text, StyleSheet, ActivityIndicator } from "react-native";
import { colors } from "../config/theme";

const VARIANTS = {
  primary: { bg: colors.orange, fg: colors.white, border: colors.orange },
  outline: { bg: colors.white, fg: colors.navy, border: colors.border },
  danger: { bg: colors.white, fg: colors.danger, border: colors.danger },
  success: { bg: colors.green, fg: colors.white, border: colors.green },
};

export default function Button({ title, onPress, variant = "primary", disabled, loading, style, testID }) {
  const v = VARIANTS[variant] || VARIANTS.primary;
  return (
    <TouchableOpacity
      testID={testID}
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.8}
      style={[styles.base, { backgroundColor: v.bg, borderColor: v.border, opacity: disabled ? 0.5 : 1 }, style]}
    >
      {loading ? <ActivityIndicator color={v.fg} /> : <Text style={[styles.text, { color: v.fg }]}>{title}</Text>}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  base: { paddingVertical: 13, paddingHorizontal: 18, borderRadius: 10, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  text: { fontSize: 15, fontWeight: "600" },
});
