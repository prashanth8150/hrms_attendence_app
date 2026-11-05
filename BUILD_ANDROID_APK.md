# Build the Android APK (with working push notifications)

Everything below is done once. Afterwards a new APK is a single command.
Time needed: about 40 minutes the first time (most of it is waiting for the cloud build).

## 0. What you need
- A Mac or PC with Node.js 20+ (`node -v`).
- A free Expo account: https://expo.dev/signup
- A free Google account for Firebase (Android push notifications go through Google's FCM).
- Your API address. This build is pointed at `https://hrms.anametaiot.com/api` (see `src/config/env.js`).
  If your API lives at a different path, change that one line **before** building: the address is baked into the APK.
  Check it first: opening `https://hrms.anametaiot.com/api/health` in a browser should show a small JSON reply.

## 1. Set up the project
```bash
cd anametaiot-attendance-mobile
npm install
npm install -g eas-cli
eas login                 # your Expo account
eas init                  # creates the project on expo.dev and writes its id into app.json; answer Yes
```

## 2. Firebase (this is what makes push work on Android)
1. https://console.firebase.google.com -> **Add project** (any name, e.g. "AnametaIOT Attendance"; Analytics can be off).
2. In the project: **Add app -> Android**. Package name must be exactly `com.anametaiot.attendance`. Register it.
3. Download **google-services.json** and put it in the project folder (next to `app.json`).
4. Open `app.json` and add one line inside `"android": { ... }`:
   ```json
   "googleServicesFile": "./google-services.json",
   ```
5. Firebase -> Project settings (gear) -> **Service accounts** -> **Generate new private key**. A `.json` file downloads.
6. Give that key to Expo (this lets Expo's push service deliver to your app):
   ```bash
   eas credentials
   ```
   choose **Android -> production (or the profile you build) -> Google Service Account -> Manage your Google Service
   Account Key for Push Notifications (FCM V1) -> Set up a Google Service Account Key -> upload the file from step 5**.
   (Or in the browser: expo.dev -> your project -> Credentials -> Android -> FCM V1 service account key -> upload.)

If you skip step 6 the app installs and works, but **no push notification will ever arrive**.

## 3. Build the APK
```bash
eas build -p android --profile preview
```
- First time it asks to generate an Android keystore: answer **Yes** (Expo stores it for you; later updates keep the same signature).
- It uploads and builds in the cloud (10-20 min). At the end you get a link and a QR code to the **.apk**.
- Open the link on the phone (or download it and send it over), tap it, allow "Install unknown apps" for that browser/app, install.

To publish on Google Play later: `eas build -p android --profile production` makes an `.aab` for the Play Console.

## 4. Allow notifications on the phone
On first launch accept **Allow notifications** and **Location**. On some phones (Xiaomi/Redmi, Oppo, Vivo, Realme, OnePlus)
also set: Settings -> Apps -> AnametaIOT Attendance -> **Battery: No restrictions / Autostart ON**, otherwise the
phone's battery saver can hold reminders back.

## 5. Server side: make the reminder times fire
The reminders are sent by your server on a timer (the app itself does not schedule them), so people on leave or
holidays are skipped and managers get "who hasn't clocked in" alerts.

1. In the backend `.env`: `INTERNAL_TASK_SECRET=<long random string>` and restart the backend.
2. On the server run `crontab -e` and add (times are India time because of the `CRON_TZ` line; Monday-Friday only; change the times as you like):
   ```
   CRON_TZ=Asia/Kolkata
   30 9  * * 1-5 curl -s -X POST https://hrms.anametaiot.com/api/attendance/internal/attendance-reminders -H "X-Internal-Secret: YOUR_SECRET" -H "Content-Type: application/json" -d '{"kind":"clock_in_reminder"}'
   0  10 * * 1-5 curl -s -X POST https://hrms.anametaiot.com/api/attendance/internal/attendance-reminders -H "X-Internal-Secret: YOUR_SECRET" -H "Content-Type: application/json" -d '{"kind":"manager_missing_alert"}'
   30 18 * * 1-5 curl -s -X POST https://hrms.anametaiot.com/api/attendance/internal/attendance-reminders -H "X-Internal-Secret: YOUR_SECRET" -H "Content-Type: application/json" -d '{"kind":"clock_out_reminder"}'
   ```
   (Working Saturdays? use `1-6` instead of `1-5`.) Holidays and people on approved leave are skipped automatically.
3. **Check the server's own clock**: run `date`. The attendance "today" is the server's date, so the server should be on India time
   (`sudo timedatectl set-timezone Asia/Kolkata`, then restart the backend). If it stays on UTC, a punch made between 00:00 and 05:30 IST
   is filed under the previous day.

## 6. Test that push really works (2 minutes)
1. Sign in on the phone with an employee who has **not** clocked in today. Leave the app (go to the home screen).
2. On any computer run (with your secret):
   ```bash
   curl -X POST https://hrms.anametaiot.com/api/attendance/internal/attendance-reminders \
     -H "X-Internal-Secret: YOUR_SECRET" -H "Content-Type: application/json" -d '{"kind":"clock_in_reminder"}'
   ```
   It answers `{"sent": N}`. Within a few seconds the phone shows "Don't forget to clock in".
3. Nothing arrived? Check, in this order:
   - the reply was `{"sent": 0}` -> that person already clocked in, is on leave, or today is a holiday; or the phone never registered a token
     (open the app once while logged in, with internet, notifications allowed);
   - `sent` > 0 but no notification -> step 2.6 (FCM key) or `google-services.json` was missing at build time: fix and rebuild;
   - reminders work by `curl` but not at the scheduled time -> the cron lines (step 5) or the server time zone.
