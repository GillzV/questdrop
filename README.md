# Quest Drop — Android app

Turn chores, workouts and favors into quests on a real map. Private groups you join with an invite code, photo proof, approve/deny, custom rewards, and a floor plan of your house for home tasks.

Built with **Expo (React Native) + Firebase**, with free OpenStreetMap maps (MapLibre + OpenFreeMap — no map API key needed). Everything below is free.

---

## What you need

- A computer with **Node.js 20+** (`node -v` to check)
- A Google account (for Firebase)
- A free **Expo** account: https://expo.dev/signup
- Your Android phone

---

## 1. Install

```bash
cd questdrop
npm install
npm install -g eas-cli
eas login
```

## 2. Firebase (logins + group data)

1. Go to https://console.firebase.google.com → **Add project** (name it `questdrop`; Analytics optional).
2. **Build → Authentication → Get started → Sign-in method → Anonymous → Enable.**
   (Each phone gets a private account automatically — no passwords.)
3. **Build → Firestore Database → Create database** → pick a region near you → *Start in production mode*.
4. In Firestore, open the **Rules** tab, delete what's there, paste everything from `firestore.rules` in this folder, and click **Publish**.
   These rules are what make groups private: only members can read a group, and you can only become a member with its code.
5. **Project settings (gear) → General → Your apps → Web (`</>`)** → register an app (any nickname) → copy the `firebaseConfig` values into `src/firebaseConfig.ts`.

## 3. Build the APK

```bash
eas init          # links the project to your Expo account (adds a projectId to app.json)
npm run build     # = eas build -p android --profile preview
```

The build runs in Expo's cloud (~10–20 min). When it finishes you get a link/QR code — open it on your phone, download the `.apk`, and install it (allow "install unknown apps" if Android asks).

Send the same link to whoever you want in your group.

## 4. (Optional) Push notifications

Get pinged when someone gives you a quest, submits proof, or approves/denies:

1. Firebase console → Project settings → **Add app → Android** → package name `com.questdrop.app` → download **`google-services.json`** into this folder.
2. In `app.json`, inside `"android"`, add: `"googleServicesFile": "./google-services.json",`
3. Firebase console → Project settings → **Service accounts → Generate new private key** (downloads a JSON — keep it private, don't put it in this folder or GitHub).
4. Run `eas credentials -p android` → *Google Service Account* → *Push Notifications (FCM V1)* → upload that JSON.
5. `npm run build` again.

Without this step everything still works — you just won't get notifications.

---

## Using the app

- **First launch:** make your player card → **Create a group** or **Join** with an invite code.
- **Invite:** tap the group name → **Make an invite code**. Each code works for **5 minutes** only, so nobody can guess their way in. Owners can remove members; removed people can't rejoin.
- **All tab** (shows **!** when there are new quests): every quest. **Hide completed**, **Select** to mass-delete, **Clean up** to delete completed quests older than a week / month / 3 months.
- **Mine tab:** quests waiting for your approval (badge), quests for you, quests you posted.
- **Quests:** presets (1 hour cardio, 30 min workout, coffee…) or your own. Put them on a **map pin**, in a room of a **place**, or **anywhere**. Proof can be a **photo or a short video** (up to ~15 s).
- **Places tab:** add homes, work, the gym, school… Tap it on the map, trace the border, draw rooms, drop chores inside. Anyone in the group can **join** a place.
- **Rewards tab:** link a reward to one or more quests. Only the person who completed them can **claim** it. The giver then taps **Mark as given** (optional photo/video proof). Given rewards can be deleted or cleared.
- **More tab:** Checklists (shared or private), Gym tracker, Food tracker, Drives & speed, Location history, Leaderboards.

### Location sharing (Life360-style)
Turn it on in your profile (tap your picture). Android will ask for location **"Allow all the time"** — pick that. A small ongoing notification shows while it runs. It shares your live location (with battery %), places you stay at 5+ minutes, and drives (auto-detected above 12 mph) with speed timelines and top-speed / miles leaderboards. Each person turns it on for themselves.

- **History** (More → Location history) keeps drives and places for **14 days**, then deletes them automatically. **☆ Save** a drive or visit to keep it (Saved tab). **Wipe my history** deletes yours anytime, and **Pause** stops recording drives/visits for 1 hr, 8 hr or until you resume (live location keeps sharing).
- **Label spots:** tap a person's bubble or a visit → **Label this spot** (e.g. "Gym"). It becomes a place, and anyone there shows as "At Gym".
- **Delete one day:** in Location history, go to a day and tap **Delete this day**.
- **Stores on the map:** zoom in to see stores, restaurants, gas stations, parks… Tap one for **+ Quest here** or **Directions**. The 🔍 button searches the area you're looking at (Starbucks, Walmart, Target…). When dropping a quest pin, tapping a store snaps the pin to it.
- **People on the map:** tap a bubble for where they are, battery, **Directions** (opens Google Maps), and history. People close together merge into one bubble until you zoom in.

### Notifications
New quests, submitted quests, approvals/denials, completed quests, unlocked/claimed/given rewards. Push needs step 4 above (google-services.json + FCM key).


### Admins & alerts
- The **owner** can make anyone an **admin** (tap the group name → each member has **Make admin**).
- **Admins** get an **Alerts** tile in the More tab: tap a member to send a loud **“look at your phone”** ping — it takes over their screen with an alarm and vibration, even with the app closed.
- **Secret prank (owner only):** set a secret code in Alerts → Set code. Then **long-press the group name** on the map, type your code, and pick someone. Fires a full-screen red alarm for 5 seconds.
- **Opt out:** anyone can turn off alerts in their profile (the “look at your phone” toggle). That’s respected for everyone, owner included.
- Alerts firing while the app is fully closed needs push set up (step 4 of this README). While the app is open or in the background they fire instantly.

### Updating the security rules
Whenever `firestore.rules` changes, run from this folder:
```bash
git pull
firebase deploy --only firestore:rules
```

## Developing

```bash
npx expo start
```

The app uses native modules (MapLibre maps), so it won't run in Expo Go. For fast iteration, build a dev client once: `eas build -p android --profile development`, install it, then `npx expo start` and the app reloads as you edit.

## Project layout

```
App.tsx              fonts, startup flow (profile → group → map)
firestore.rules      security rules (paste into Firebase)
src/firebaseConfig.ts   ← your keys go here
src/api.ts           Firebase reads/writes, invite codes, push sending
src/store.tsx        app state, GPS, notifications, all actions
src/MapScreen.tsx    map, pins, top bar, bottom tabs, modes (drop pin / set house / border)
src/Panels.tsx       Party / Mine / House / Rewards / Review lists
src/QuestCard.tsx    the quest popup (proof, approve, deny)
src/HouseScreen.tsx  floor plan editor with 3D tilt
src/Dialogs.tsx      profile, create/join, invite, new quest, proof, reward, room
src/theme.ts         colors and fonts
src/mapStyle.ts      the custom map colors (OpenFreeMap tiles)
```

## Notes

- Proof photos are shrunk to ~50–100 KB and stored inside Firestore, so you don't need paid Firebase Storage.
- Free Firestore limits (50k reads / 20k writes per day) are plenty for a friend group.
- Change the package name `com.questdrop.app` in `app.json` before publishing to the Play Store.
