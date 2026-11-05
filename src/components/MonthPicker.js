import { useEffect, useState } from "react";
import { Modal, View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { colors } from "../config/theme";
import { MONTH_NAMES } from "../utils/datetime";

// Jump straight to any month of any year (no tapping "back" 20 times).
export default function MonthPicker({ visible, year, month, onPick, onClose, allowFuture = false }) {
  const now = new Date();
  const [y, setY] = useState(year);
  useEffect(() => { if (visible) setY(year); }, [visible, year]);
  if (!visible) return null;
  const isFuture = (m) => !allowFuture && (y > now.getFullYear() || (y === now.getFullYear() && m > now.getMonth() + 1));
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={onClose}>
        <View style={styles.box} onStartShouldSetResponder={() => true}>
          <View style={styles.yearRow}>
            <TouchableOpacity onPress={() => setY(y - 1)} style={styles.yearBtn}><Text style={styles.yearBtnText}>‹</Text></TouchableOpacity>
            <Text style={styles.year}>{y}</Text>
            <TouchableOpacity onPress={() => setY(y + 1)} disabled={allowFuture ? y >= 2100 : y >= now.getFullYear()} style={styles.yearBtn}>
              <Text style={[styles.yearBtnText, (allowFuture ? y >= 2100 : y >= now.getFullYear()) && { opacity: 0.3 }]}>›</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.grid}>
            {MONTH_NAMES.map((name, i) => {
              const active = y === year && i + 1 === month;
              return (
                <TouchableOpacity key={name} disabled={isFuture(i + 1)} style={[styles.monthBtn, active && styles.monthBtnActive]} onPress={() => onPick(i + 1, y)}>
                  <Text style={[styles.monthText, active && { color: colors.white }, isFuture(i + 1) && { opacity: 0.3 }]}>{name.slice(0, 3)}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </TouchableOpacity>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(6,36,84,0.45)", justifyContent: "center", padding: 30 },
  box: { backgroundColor: colors.white, borderRadius: 16, padding: 18 },
  yearRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", marginBottom: 14 },
  yearBtn: { paddingHorizontal: 22, paddingVertical: 4 },
  yearBtnText: { fontSize: 24, color: colors.navy, fontWeight: "700" },
  year: { fontSize: 18, fontWeight: "800", color: colors.text, minWidth: 70, textAlign: "center" },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  monthBtn: { width: "25%", paddingVertical: 12, alignItems: "center", borderRadius: 10 },
  monthBtnActive: { backgroundColor: colors.navy },
  monthText: { fontSize: 14, fontWeight: "600", color: colors.text },
});
