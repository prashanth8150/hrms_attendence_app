import { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, RefreshControl } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import client from "../api/client";
import { useAuth } from "../context/AuthContext";
import { Card, CardTitle } from "../components/Card";
import Button from "../components/Button";
import StatusBadge from "../components/StatusBadge";
import Banner from "../components/Banner";
import WorkLocationModal from "../components/WorkLocationModal";
import { getCurrentLocation } from "../utils/location";
import { captureSelfie } from "../utils/selfie";
import { postPunch } from "../utils/punch";
import { fmtTime, fmtHours } from "../utils/datetime";
import { colors } from "../config/theme";

export default function HomeScreen() {
  const { user, canClockInOut } = useAuth();
  const [record, setRecord] = useState(null);
  const [selfieRequired, setSelfieRequired] = useState(false);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);
  const [error, setError] = useState("");
  const [now, setNow] = useState(new Date());
  const [chooseWorkLocation, setChooseWorkLocation] = useState(false);

  const load = useCallback(async () => {
    try {
      const [today, policy] = await Promise.all([client.get("/attendance/today"), client.get("/attendance/policy")]);
      setRecord(today.data.record);
      setSelfieRequired(!!policy.data.selfie_required);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { setNow(new Date()); load(); }, [load]));

  const punch = async (kind, reason, workLocationId, verifiedLocation = null) => {
    setActing(true); setError("");
    try {
      let selfie = null;
      if (selfieRequired) {
        const shot = await captureSelfie();
        if (shot.error) { setError(shot.error); return; }
        if (shot.cancelled) { setError("Your company requires a selfie to clock in/out."); return; }
        selfie = shot.file;
      }
      const location = verifiedLocation || await getCurrentLocation();
      if (!location) {
        setError("Location is required to clock in or out. Enable location permission and try again from an office.");
        return;
      }
      if (!verifiedLocation) {
        const { data: geofence } = await client.post("/attendance/location-check", location);
        if (!geofence.office_configured) {
          setError("Clocking in or out is unavailable until a Super Admin configures an active office location.");
          return;
        }
        if (!geofence.within_office) {
          setError("You are outside the office geofence. Move within an active office radius to clock in or out.");
          return;
        }
      }
      await postPunch(kind, { location, selfie, reason, workLocationId });
      await load();
    } catch (err) {
      const msg = err?.response?.data?.message || `Could not ${kind === "clock-in" ? "clock in" : "clock out"}.`;
      setError(msg);
      if (err?.response?.data?.selfie_required) setSelfieRequired(true); // policy was switched on since this screen loaded
    } finally {
      setActing(false);
    }
  };

  const sessions = record?.sessions || [];
  const clockedInNow = !!record?.currently_clocked_in;
  const canCheckInAgain = !!record?.clock_in && !clockedInNow;
  const lastCheckOut = canCheckInAgain ? fmtTime(record.clock_out) : null;

  const greeting = now.getHours() < 12 ? "Good morning" : now.getHours() < 17 ? "Good afternoon" : "Good evening";

  const continueWithWorkLocation = (workLocation, location, reason) => {
    if (!workLocation || !location) return;
    setChooseWorkLocation(false);
    punch("clock-in", reason || undefined, workLocation.id, location);
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{ padding: 16 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.orange} />}
    >
      <Text style={styles.greeting}>{greeting}, {user?.full_name?.split(" ")[0]}</Text>
      <Text style={styles.date}>{now.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}</Text>

      {!canClockInOut ? (
        <Card style={{ marginTop: 18 }}>
          <Text style={{ color: colors.textMuted, fontSize: 13.5, lineHeight: 19 }}>
            Contract placements log hours via timesheets, not clock in/out — ask your Finance contact if you need
            attendance recorded here.
          </Text>
        </Card>
      ) : (
        <Card style={{ marginTop: 18 }}>
          <CardTitle>Today</CardTitle>
          <Banner variant="info" testID="office-geofence-banner">Clock in and out only from within an active office radius. Location permission is required.</Banner>
          {error ? <Banner variant="error">{error}</Banner> : null}
          {selfieRequired ? (
            <Banner variant="info">A selfie is required. Tapping the button below opens the front camera first.</Banner>
          ) : null}

          <View style={styles.timesRow}>
            <View style={styles.timeBlock}>
              <Text style={styles.timeLabel}>First In</Text>
              <Text style={styles.timeValue}>{fmtTime(record?.clock_in)}</Text>
            </View>
            <View style={styles.timeBlock}>
              <Text style={styles.timeLabel}>{clockedInNow ? "Clocked In" : "Last Out"}</Text>
              <Text style={styles.timeValue}>{clockedInNow ? "Now" : fmtTime(record?.clock_out)}</Text>
            </View>
            <View style={styles.timeBlock}>
              <Text style={styles.timeLabel}>Status</Text>
              <StatusBadge status={record?.status} />
            </View>
          </View>

          {!record?.clock_in ? (
            <Button title={acting ? "Please wait..." : selfieRequired ? "Take Selfie & Clock In" : "Clock In"} onPress={() => setChooseWorkLocation(true)} loading={acting} style={{ marginTop: 16 }} />
          ) : clockedInNow ? (
            <Button title={acting ? "Please wait..." : selfieRequired ? "Take Selfie & Clock Out" : "Clock Out"} onPress={() => punch("clock-out")} loading={acting} variant="success" style={{ marginTop: 16 }} />
          ) : (
            <>
              <Banner variant="info">
                You clocked out at {lastCheckOut}. {record.total_hours ? `${fmtHours(record.total_hours)} worked today. ` : ""}
                Clocked out by mistake, or coming back? You can check in again — you'll be asked for a reason, and your manager can see it.
              </Banner>
              <Button title="Check in again" variant="outline" onPress={() => setChooseWorkLocation(true)} disabled={acting} loading={acting} />
            </>
          )}

          {sessions.length > 0 ? (
            <View style={styles.sessions}>
              <Text style={styles.sessionsTitle}>TODAY'S SESSIONS{record.total_hours ? `  ·  ${fmtHours(record.total_hours)} worked` : ""}</Text>
              {sessions.map((x) => (
                <View key={x.session_no} style={styles.sessionRow}>
                  <Text style={styles.sessionNo}>{x.session_no}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.sessionTime}>
                      {fmtTime(x.clock_in)} → {x.clock_out ? fmtTime(x.clock_out) : "now"}
                      {x.clock_out ? `   (${fmtHours(x.duration_hours)})` : ""}
                    </Text>
                    {x.reentry_reason ? <Text style={styles.sessionReason}>↻ “{x.reentry_reason}”</Text> : null}
                  </View>
                </View>
              ))}
            </View>
          ) : null}
        </Card>
      )}
      <WorkLocationModal
        visible={chooseWorkLocation}
        isReentry={canCheckInAgain}
        onCancel={() => setChooseWorkLocation(false)}
        onContinue={continueWithWorkLocation}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  greeting: { fontSize: 22, fontWeight: "800", color: colors.text, marginTop: 6 },
  date: { fontSize: 13.5, color: colors.textMuted, marginTop: 2 },
  timesRow: { flexDirection: "row", justifyContent: "space-between" },
  timeBlock: { alignItems: "flex-start" },
  timeLabel: { fontSize: 11.5, color: colors.textMuted, marginBottom: 4, textTransform: "uppercase", letterSpacing: 0.3 },
  timeValue: { fontSize: 17, fontWeight: "700", color: colors.text },
  sessions: { marginTop: 18, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 14 },
  sessionsTitle: { fontSize: 11, fontWeight: "800", color: colors.textMuted, letterSpacing: 0.6, marginBottom: 8 },
  sessionRow: { flexDirection: "row", alignItems: "flex-start", marginBottom: 8 },
  sessionNo: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.navy, color: colors.white, fontSize: 12, fontWeight: "800", textAlign: "center", lineHeight: 22, marginRight: 10, overflow: "hidden" },
  sessionTime: { fontSize: 14, fontWeight: "600", color: colors.text },
  sessionReason: { fontSize: 12.5, color: colors.orangeDark, marginTop: 2, fontStyle: "italic" },
});
