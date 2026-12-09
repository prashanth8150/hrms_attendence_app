import { useCallback, useLayoutEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
} from "react-native";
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

export default function HomeScreen({ navigation }) {
  const { user, canClockInOut } = useAuth();
  const [record, setRecord] = useState(null);
  const [selfieRequired, setSelfieRequired] = useState(false);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);
  const [error, setError] = useState("");
  const [announcements, setAnnouncements] = useState([]);
  const [announcementsLoading, setAnnouncementsLoading] = useState(true);
  const [announcementsError, setAnnouncementsError] = useState("");
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationsError, setNotificationsError] = useState("");
  const [notificationsVisible, setNotificationsVisible] = useState(false);
  const [markingNotification, setMarkingNotification] = useState(null);
  const [markingAllRead, setMarkingAllRead] = useState(false);
  const [now, setNow] = useState(new Date());
  const [chooseWorkLocation, setChooseWorkLocation] = useState(false);
  const scrollRef = useRef(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [today, policy] = await Promise.all([client.get("/attendance/today"), client.get("/attendance/policy")]);
      setRecord(today.data.record);
      setSelfieRequired(!!policy.data.selfie_required);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadAnnouncements = useCallback(async () => {
    setAnnouncementsLoading(true);
    setAnnouncementsError("");
    try {
      const { data } = await client.get("/announcements");
      if (!Array.isArray(data)) throw new Error("The announcements response was not a list.");
      setAnnouncements(data);
    } catch (err) {
      setAnnouncementsError(err?.response?.data?.message || "Could not load announcements. Pull to refresh and try again.");
    } finally {
      setAnnouncementsLoading(false);
    }
  }, []);

  const loadNotifications = useCallback(async () => {
    setNotificationsLoading(true);
    setNotificationsError("");
    try {
      const { data } = await client.get("/notifications/inbox");
      if (!Array.isArray(data?.items) || typeof data?.unread_count !== "number") {
        throw new Error("The notifications response was invalid.");
      }
      setNotifications(data.items);
      setUnreadCount(data.unread_count);
    } catch (err) {
      setNotificationsError(err?.response?.data?.message || "Could not load notifications.");
    } finally {
      setNotificationsLoading(false);
    }
  }, []);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}
          onPress={() => {
            setNotificationsVisible(true);
            loadNotifications();
          }}
          style={styles.headerButton}
        >
          <View style={styles.bellIcon}>
            <View style={styles.bellDome} />
            <View style={styles.bellBase} />
            <View style={styles.bellClapper} />
            {unreadCount > 0 ? (
              <View style={styles.unreadBadge}>
                <Text style={styles.unreadBadgeText}>{unreadCount > 99 ? "99+" : unreadCount}</Text>
              </View>
            ) : null}
          </View>
        </TouchableOpacity>
      ),
    });
  }, [loadNotifications, navigation, unreadCount]);

  const refresh = useCallback(() => {
    load();
    loadAnnouncements();
    loadNotifications();
  }, [load, loadAnnouncements, loadNotifications]);

  useFocusEffect(useCallback(() => { setNow(new Date()); refresh(); }, [refresh]));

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

  const markNotificationRead = async (notification) => {
    if (notification.read_at || markingNotification === notification.id) return;
    setMarkingNotification(notification.id);
    setNotificationsError("");
    try {
      const { data } = await client.put(`/notifications/inbox/${notification.id}/read`);
      setNotifications((current) => current.map((item) => item.id === notification.id ? data : item));
      setUnreadCount((current) => Math.max(0, current - 1));
    } catch (err) {
      setNotificationsError(err?.response?.data?.message || "Could not update this notification.");
    } finally {
      setMarkingNotification(null);
    }
  };

  const markAllNotificationsRead = async () => {
    setMarkingAllRead(true);
    setNotificationsError("");
    try {
      await client.put("/notifications/inbox/read-all");
      await loadNotifications();
    } catch (err) {
      setNotificationsError(err?.response?.data?.message || "Could not update notifications.");
    } finally {
      setMarkingAllRead(false);
    }
  };

  const announcementsSection = (
    <Card style={styles.announcements}>
      <CardTitle subtitle="Company updates and notices">Announcements</CardTitle>
      {announcementsError ? <Banner variant="error">{announcementsError}</Banner> : null}
      <ScrollView style={styles.announcementList} nestedScrollEnabled>
        {announcementsLoading && announcements.length === 0 ? (
          <Text style={styles.announcementEmpty}>Loading announcements...</Text>
        ) : announcements.length > 0 ? (
          announcements.slice(0, 5).map((announcement) => {
            const createdAt = new Date(announcement.created_at);
            const dateLabel = Number.isNaN(createdAt.getTime())
              ? ""
              : createdAt.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
            const meta = [announcement.author_name, dateLabel].filter(Boolean).join(" · ");

            return (
              <View key={announcement.id} style={styles.announcement}>
                <Text style={styles.announcementTitle}>{announcement.title}</Text>
                <Text style={styles.announcementBody}>{announcement.body}</Text>
                {meta ? <Text style={styles.announcementMeta}>{meta}</Text> : null}
              </View>
            );
          })
        ) : !announcementsLoading && !announcementsError ? (
          <Text style={styles.announcementEmpty}>No announcements right now.</Text>
        ) : null}
      </ScrollView>
      {announcementsError ? (
        <Button title="Retry" variant="outline" onPress={loadAnnouncements} style={{ marginTop: 8 }} />
      ) : null}
    </Card>
  );

  return (
    <ScrollView
      ref={scrollRef}
      style={styles.screen}
      contentContainerStyle={{ padding: 16 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} tintColor={colors.orange} />}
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
            <Button title={acting ? "Please wait..." : selfieRequired ? "Take Selfie & Clock Out" : "Clock Out"} onPress={() => punch("clock-out")} loading={acting} style={{ marginTop: 16 }} />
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
      {announcementsSection}
      <Modal
        visible={notificationsVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setNotificationsVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.notificationSheet}>
            <View style={styles.notificationHeader}>
              <View>
                <Text style={styles.notificationHeading}>Notifications</Text>
                <Text style={styles.notificationSubheading}>
                  {unreadCount ? `${unreadCount} unread` : "You're all caught up"}
                </Text>
              </View>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Close notifications"
                onPress={() => setNotificationsVisible(false)}
                style={styles.closeButton}
              >
                <Text style={styles.closeButtonText}>×</Text>
              </TouchableOpacity>
            </View>
            {unreadCount > 0 ? (
              <Button
                title={markingAllRead ? "Marking..." : "Mark all as read"}
                variant="outline"
                onPress={markAllNotificationsRead}
                loading={markingAllRead}
                disabled={markingAllRead}
                style={styles.markAllButton}
              />
            ) : null}
            {notificationsError ? <Banner variant="error">{notificationsError}</Banner> : null}
            <ScrollView style={styles.notificationList}>
              {notificationsLoading && notifications.length === 0 ? (
                <ActivityIndicator color={colors.orange} style={{ marginTop: 24 }} />
              ) : notifications.length === 0 && !notificationsError ? (
                <Text style={styles.notificationEmpty}>No notifications yet.</Text>
              ) : (
                notifications.map((notification) => {
                  const createdAt = new Date(notification.created_at);
                  const dateLabel = Number.isNaN(createdAt.getTime())
                    ? ""
                    : createdAt.toLocaleString("en-IN", {
                      day: "numeric",
                      month: "short",
                      hour: "numeric",
                      minute: "2-digit",
                    });
                  const isUnread = !notification.read_at;
                  return (
                    <TouchableOpacity
                      key={notification.id}
                      accessibilityRole="button"
                      accessibilityLabel={`${isUnread ? "Unread: " : ""}${notification.title}`}
                      onPress={() => markNotificationRead(notification)}
                      disabled={!isUnread || markingNotification === notification.id}
                      style={[styles.notificationItem, isUnread && styles.unreadNotification]}
                    >
                      <View style={[styles.notificationDot, !isUnread && styles.readNotificationDot]} />
                      <View style={styles.notificationText}>
                        <Text style={styles.notificationTitle}>{notification.title}</Text>
                        <Text style={styles.notificationBody}>{notification.body}</Text>
                        {dateLabel ? <Text style={styles.notificationDate}>{dateLabel}</Text> : null}
                      </View>
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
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
  headerButton: { width: 44, height: 40, alignItems: "center", justifyContent: "center" },
  bellIcon: { width: 22, height: 22 },
  bellDome: {
    position: "absolute",
    left: 4,
    top: 2,
    width: 14,
    height: 14,
    borderWidth: 1.8,
    borderColor: colors.white,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    borderBottomWidth: 0,
  },
  bellBase: { position: "absolute", left: 2, top: 15, width: 18, height: 2, borderRadius: 1, backgroundColor: colors.white },
  bellClapper: { position: "absolute", left: 9, top: 18, width: 4, height: 3, borderRadius: 2, backgroundColor: colors.white },
  unreadBadge: {
    position: "absolute",
    top: -5,
    right: -9,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 3,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.orange,
  },
  unreadBadgeText: { color: colors.white, fontSize: 9, fontWeight: "800" },
  modalOverlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(6,36,84,0.45)" },
  notificationSheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 28,
    maxHeight: "82%",
  },
  notificationHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 },
  notificationHeading: { color: colors.text, fontSize: 18, fontWeight: "800" },
  notificationSubheading: { color: colors.textMuted, fontSize: 12, marginTop: 3 },
  closeButton: { width: 36, height: 36, alignItems: "center", justifyContent: "center", borderRadius: 18, backgroundColor: colors.bg },
  closeButtonText: { color: colors.textMuted, fontSize: 25, lineHeight: 28 },
  markAllButton: { paddingVertical: 9, marginBottom: 8 },
  notificationList: { flexGrow: 0 },
  notificationEmpty: { color: colors.textMuted, textAlign: "center", paddingVertical: 28 },
  notificationItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingVertical: 13,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  unreadNotification: { backgroundColor: colors.blueBg },
  notificationDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.orange, marginTop: 5, marginRight: 10 },
  readNotificationDot: { backgroundColor: colors.border },
  notificationText: { flex: 1 },
  notificationTitle: { color: colors.text, fontSize: 13.5, fontWeight: "700" },
  notificationBody: { color: colors.text, fontSize: 12.5, lineHeight: 18, marginTop: 3 },
  notificationDate: { color: colors.textMuted, fontSize: 11, marginTop: 5 },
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
  announcements: { marginTop: 4 },
  announcementList: { maxHeight: 220 },
  announcement: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 12, marginTop: 12 },
  announcementTitle: { color: colors.text, fontSize: 14, fontWeight: "700" },
  announcementBody: { color: colors.text, fontSize: 13.5, lineHeight: 19, marginTop: 5 },
  announcementMeta: { color: colors.textMuted, fontSize: 11.5, marginTop: 7 },
  announcementEmpty: { color: colors.textMuted, fontSize: 13 },
});
