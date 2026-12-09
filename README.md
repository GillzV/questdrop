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

- **First launch:** make your player card → **Create a group** (you get a 6-character code) or **Join** with someone's code.
- **Invite:** tap the group name at the top → **Share invite**. Owners can remove members; removed people can't rejoin with the code.
- **New quest (pink +):** pick a preset (1 hour cardio, 30 min workout, coffee, dry cleaning…) or write your own, choose who it's for, and where: a **map pin**, a room in a **house**, or **anywhere**. Add an optional reward.
- **Complete:** open a quest → **Complete quest** → snap a photo and/or write a note → anyone else in the group approves or denies (with a reason).
- **Rewards tab:** link a reward to one or more quests; when all are approved it can be **claimed**.
- **House tab:** set your house on the map and tap the corners of your lot. That shape becomes your floor plan. **Edit rooms** → drag to draw rooms → add tasks per room. Toggle 3D/flat.
- **Review tab:** quests waiting on your approval (badge shows how many).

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
