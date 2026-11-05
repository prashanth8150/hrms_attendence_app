import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import Constants from "expo-constants";
import { Platform } from "react-native";
import client from "../api/client";

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowAlert: true, shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

// Asks for permission, gets this device's Expo push token, and registers it
// with the backend so clock-in reminders and regularization updates can reach
// it. Safe to call every time the app opens — the backend just re-points an
// existing token rather than erroring on a duplicate.
export async function registerForPushNotifications() {
  try {
    if (!Device.isDevice) return; // push tokens don't work on simulators without extra setup
    const existing = await Notifications.getPermissionsAsync();
    let status = existing.status;
    if (status !== "granted") {
      const requested = await Notifications.requestPermissionsAsync();
      status = requested.status;
    }
    if (status !== "granted") return;

    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", { name: "default", importance: Notifications.AndroidImportance.HIGH, vibrationPattern: [0, 250, 250, 250], lightColor: "#e05e00" });
    }

    const projectId = Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId;
    const { data: token } = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
    await client.post("/notifications/register-device", { token, platform: Platform.OS });
    return token;
  } catch {
    // Push is a convenience, not a requirement — never block the app on this.
    return null;
  }
}

export async function unregisterPushToken(token) {
  if (!token) return;
  try {
    await client.post("/notifications/unregister-device", { token });
  } catch {
    // best-effort
  }
}
