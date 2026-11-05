import { View, Text, StyleSheet } from "react-native";
import { colors } from "../config/theme";

const VARIANTS = {
  warn: { bg: colors.warningBg, fg: "#8a5a00" },
  error: { bg: colors.dangerBg, fg: colors.danger },
  info: { bg: colors.blueBg, fg: colors.blue },
};

export default function Banner({ children, variant = "info", testID }) {
  const v = VARIANTS[variant] || VARIANTS.info;
  return (
    <View testID={testID} style={[styles.box, { backgroundColor: v.bg }]}>
      <Text style={[styles.text, { color: v.fg }]}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: 10, padding: 12, marginBottom: 14 },
  text: { fontSize: 13, lineHeight: 18 },
});
