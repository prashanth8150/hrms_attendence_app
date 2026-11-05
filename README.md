# AnametaIOT Attendance — Mobile App

A standalone attendance app (React Native, built with Expo) for the AnametaIOT HRMS.
It talks to the same backend API as the web app, which enforces office geofences for
clock-in and clock-out.

## What it does

**Everyone who clocks in/out**
- **Stay signed in** — a 30-day refresh token alongside the 12-hour access token; the app renews silently.
- **Clock in / out** with GPS captured on each punch.
- **Selfie at clock-in/out — optional, OFF by default.** A Manager or HR Operations turns it on
  under Profile → Attendance Policy. Once on, it is mandatory for every employee: the app opens the
  front camera before each punch, and the server refuses a punch with no selfie (so it can't be
  bypassed by an old app or a direct API call).
- **Check in more than once a day.** Clocked out by mistake (or stepping out and coming back)? Tap
  **Check in again**, pick or type a **reason**, and carry on. The reason is saved with that session and is
  visible to your manager — there is no approval step, it simply isn't hidden. Hours worked are the sum of
  all sessions (time spent away is not counted). Up to 10 check-ins a day. The selfie rule, if on, applies to
  every check-in/out.
- **Office geofencing** — GPS is required for every clock-in and clock-out. Punches are accepted only
  inside an active office radius; missing location, no configured office, or an outside location is refused.
- **My History** — a colour-coded calendar (holidays and approved leave overlaid) or a list, for
  **any month of any year** (tap the month title to jump). **Tap any day** to see the exact
  check-in and check-out times (to the second), notes, work location, whether each punch was in an office,
  a map link for each recorded punch, the selfies,
  total hours and any regularization history. Days with nothing recorded say so, and offer
  "Request Regularization" where it makes sense.
- **Regularization requests**, with a reason picked from the manager-defined list.
- **Holidays** and **Profile**.
- **Push notifications** — clock-in/out reminders, request approved/rejected, manager alerts.

**Managers (their direct reports) and HR Operations (everyone)**
- **Team tab = the live picture of the day** — everyone in scope *including people who haven't punched in*,
  with status, times, "Clocked in now", and where each person **last punched** (tap to open the map).
  Summary counters and filters: Not in yet · Clocked in now · Outside office · On leave. Browse any past date.
- **Re-entries are shown professionally, not buried**: on each team row (sessions, latest re-check-in time and
  the reason given), as a counter and filter, and in a dedicated **Re-entries report** (Today / 7 / 30 days):
  who checked in again, when they had checked out, minutes away, the reason in their own words, and whether it
  was outside the office. Tap an entry to jump to that day.
- **Tap a person for the complete view** — their calendar for any month, last known location,
  every session of every day as a timeline (check-in/out to the second, where, selfie, minutes away, and the
  reason for each re-check-in highlighted), regularization history, and an all-activity list.
- **Regularization Requests** queue (approve, or reject with a required comment).
- **Correct a day directly — no request needed.** On any person's day tap **Edit times** (change the
  check-in / check-out times, add or remove a check-in, or mark the day Absent) or **Regularize** (excuse the
  day by choosing one of the defined reasons; for a day with no punches you can also record the times).
  A reason is mandatory, times are typed in office time (24-hour, IST), the original GPS/selfie evidence is
  kept, the day shows "Corrected by <manager> — <why>", a pending request for that day is settled
  automatically, and the employee gets a push. Managers act on their direct reports, HR Operations on anyone;
  nobody can correct their own attendance, and Operations is view-only.
- **Export to Excel** (⬇ Excel pill): Team day, Re-entries report, one person's month, Regularization
  requests, Holidays and *My history*. The file is built by the backend with your own login, so the same
  privacy rules apply (Operations gets times/status only), then the phone's share sheet opens — Save to Files,
  Drive, Mail, WhatsApp, Excel.
- **Attendance Policy** switch (selfie on/off) and **Office Locations** (geofence centres) under Profile.

**Office geofencing**
- Every employee must clock in and out from within an active office radius. The app captures GPS immediately
  before each punch and checks the configured office geofences; the server validates the same coordinates.
  Missing location, an outside location, or no active office configuration prevents the punch. Super Admins
  manage office locations under Profile → Office Locations. Day details show the work location, in/out-of-office
  status, and an **Open in Maps** link for each captured punch.

**Super Admin (new role)**
- Full attendance access to everyone, with exact locations and selfies, plus everything a manager and HR Operations
  can do (correct any day except their own, approve/reject all regularizations, export team data).
- The **only** role that can add, retire or remove **Office Locations** (the geofence centres). Everyone else sees
  them read-only. Create the first Super Admin with the SQL in `migration_super_admin_office_restriction.sql`.

**Operations role** can see team attendance times and statuses only — not locations or selfies, and cannot edit.

## Before you run it

Open `src/config/env.js` and set `API_BASE_URL` to your backend's address:

```js
export const API_BASE_URL = "https://your-backend-domain.com/api";
```

- If you're testing with **Expo Go on a physical phone** and running the backend
  locally, `localhost` means the phone itself, not your computer — use your
  computer's LAN IP instead, e.g. `http://192.168.1.20:5000/api`, and make sure
  your phone is on the same Wi-Fi network.
- For a production build, point this at your deployed backend's HTTPS URL.
- Your Flask `CORS_ORIGINS` setting does not need to include anything for this
  app — CORS only applies to browsers, and this is a native app making direct
  HTTP requests.

## Running it (Mac)

You need Node.js 20+ (`node -v`) and the backend running. Then, in this folder:

```bash
npm install
npx expo start
```

This project is on **Expo SDK 54**, which is exactly what the App Store version of **Expo Go** supports, so:

- **iPhone:** install *Expo Go* from the App Store, put the phone on the same Wi-Fi as the Mac, scan the QR
  code from `npx expo start` with the iPhone Camera app.
- **iOS Simulator:** install Xcode, then press `i` in the terminal.
- **Android:** install *Expo Go* from Google Play and scan the QR code, or press `a` for an emulator.

Set `API_BASE_URL` in `src/config/env.js` first (see above). For a phone, use your Mac's LAN IP, e.g.
`http://192.168.1.20:5000/api` (find it with `ipconfig getifaddr en0`), or an https tunnel such as ngrok
(`ngrok http 5000` → `https://xxxx.ngrok-free.app/api`). If the app can't reach the backend, open that URL
in the phone's browser first to confirm.

**What only works on a real phone:** the camera selfie, real GPS, and push notifications. Expo Go is fine for
the selfie and GPS; **push notifications are only reliable in a development / production build**
(`eas build`), since Expo Go's push support is limited and varies by platform and SDK. Everything else —
including Excel export and the share sheet — works in Expo Go.

## Building an installable app

**Step-by-step Android APK guide with working push notifications: see `BUILD_ANDROID_APK.md`.**

When you're ready to produce a real `.apk` / `.aab` (Android) or submit to the
App Store (iOS), use [EAS Build](https://docs.expo.dev/build/introduction/):

```bash
npm install -g eas-cli
eas login
eas build:configure
eas build --platform android
eas build --platform ios
```

This requires a free (or paid, for faster queues) Expo account. I did not run
this step since it needs your Apple/Google developer credentials.

## Project layout

```
App.js                        Root component (providers + navigator)
src/
  api/client.js                Axios instance, attaches the JWT, handles 401s
  config/env.js                API_BASE_URL — set this first
  config/theme.js               Colors matching the web app's brand palette
  config/roles.js               Role constants (mirrors backend app/roles.py)
  context/AuthContext.js        Login/logout, stores the token in SecureStore
  navigation/RootNavigator.js   Login screen vs. the tab bar, tabs shown per role
  screens/                      Home, History, Team, Approvals, Holidays, Profile
  components/                   Shared Button, Card, Banner, StatusBadge, modals; DayDetailModal,
                                ManagerDayModal (Edit times / Regularize), ExportButton
  utils/export.js               Excel download + share sheet (uses your own login)
```

## Required backend setup for this version








This build uses the mobile-app backend additions — see the migration and env
vars below. The app will not log in or get useful pushes until these are a
pplied:

1. **Run `migration_attendance_complete.sql`** (safe, re-runnable, covers the whole attendance flow, including Super Admin and office-only) —
   adds the regularization, holiday, push, geofence and selfie tables/columns. It does not touch existing data.
2. **Set `INTERNAL_TASK_SECRET`** in the backend's `.env` — a long random
   string. This guards the `/api/attendance/internal/attendance-reminders`
   endpoint that a cron job calls (see below); it is not used by the app itself.
3. **Schedule the reminder cron** (optional — only needed for the clock-in/out
   and manager-missing push reminders; everything else works without it).
   Three separate times, each a plain HTTP POST with the shared secret:
   ```bash
   # 9:30am — nudge anyone who hasn't clocked in
   curl -X POST https://your-backend/api/attendance/internal/attendance-reminders \
     -H "X-Internal-Secret: <your INTERNAL_TASK_SECRET>" \
     -H "Content-Type: application/json" -d '{"kind": "clock_in_reminder"}'

   # 6:30pm — nudge anyone still clocked in
   curl -X POST https://your-backend/api/attendance/internal/attendance-reminders \
     -H "X-Internal-Secret: <your INTERNAL_TASK_SECRET>" \
     -H "Content-Type: application/json" -d '{"kind": "clock_out_reminder"}'

   # 10:00am — tell each manager who on their team hasn't clocked in
   curl -X POST https://your-backend/api/attendance/internal/attendance-reminders \
     -H "X-Internal-Secret: <your INTERNAL_TASK_SECRET>" \
     -H "Content-Type: application/json" -d '{"kind": "manager_missing_alert"}'
   ```
   Put these three lines in the server's crontab (`crontab -e`) at the times
   you want. The endpoint already skips holidays automatically.
4. **Selfie storage.** Selfies are saved on the server in `backend/app/private_uploads/selfies/`
   (override with a `SELFIE_FOLDER` env var). That folder is **not** web-accessible — images are only served
   through a login-checked endpoint. Make sure it is writable by the app, **included in your backups**,
   and kept out of git (add `private_uploads/` to `.gitignore`).
5. **`requests` was added to `requirements.txt`** (used to call Expo's push
   service) — run `pip install -r requirements.txt` again after pulling these
   changes.

## Notes on privacy and limits

- **"Present location" means last known location** — where the person was at their most recent clock-in
  or clock-out, with the time it was recorded. The app does **not** track anyone continuously in the
  background, so someone who clocked in at 9am shows their 9am position, not where they are now.
  True live tracking is a separate (and much more privacy-sensitive) feature; it is not built.
- **Re-entry reasons are visible to** the person, their manager, HR Operations, and (without locations or selfies)
  the Operations role.
- **Selfies and exact locations are visible only to** the person themselves, their manager, and HR Operations.
- **Turning selfie ON affects everyone at once** and requires camera permission on each phone; the app asks
  for confirmation before enabling it. Selfies are not face-verified — they give the manager visual proof,
  nothing automatic compares them to a profile photo.
- The web app's clock-in widget also asks for a selfie when the policy is on, so web users aren't locked out.
- Reminders and the manager "not clocked in" alert only fire if the cron job above is scheduled.
- **Weekends are not modelled anywhere in HRMS** (some companies work Saturdays, so I didn't assume). On the
  Team tab, anyone with no punch on a non-holiday, non-leave day shows as "Not in yet" (today) or "Absent"
  (past dates) — **including a Saturday or Sunday**. A person's own calendar only counts days that have an
  actual record. Say the word if you want a weekly-off setting.


## How this version was tested

Every screen was exercised end-to-end against the real Flask backend (a seeded database with a manager, HR
Operations, Operations, an employee, a recruiter and a contract employee). Checks cover: sign-in and silent
token refresh, GPS punches inside/outside the office and with location denied, multi-check-in with mandatory
reason, selfie policy (on/off, camera cancelled, permission denied), calendar and day detail, regularization
request → approve / reject with comment, manager Edit times and Regularize (validation, audit trail, evidence
preserved), every Excel export (contents verified), Operations privacy (no coordinates, no edit buttons),
office locations (read-only for HR, editable by Super Admin), geofence refusals for punches outside the office or without GPS, Super Admin overall access, permission edges, removed-user lockout. Seven deliberate breakages (wrong timezone, broken refresh, missing
auth on exports, skipped selfie, permission bypass, enforcement switched off, office editing opened to everyone) were each caught. All 33 API calls the app makes were
matched against the backend's route table, and the Android and iOS bundles build.

**Not testable without a phone:** the real camera, real GPS hardware and push delivery. Please do one pass on
a physical device for those three.
