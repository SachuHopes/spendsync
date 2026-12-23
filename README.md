# SpendSync

Your expenses. Automatically tracked. An Android app (React Native, TypeScript, Kotlin) that turns bank SMS, bank app alerts and email receipts into a clear picture of your money. Everything is processed and stored on the phone.

## Get an installable test APK, with no tools on your computer

1. Create a **private** GitHub repository and upload everything in this folder, including the hidden `.github` folder.
2. Open **Actions**, choose **Android APK** and wait for it to finish.
3. Download `spendsync-test-apk`, unzip it on the phone and open the APK.
4. Android blocks sensitive permissions for apps installed outside Google Play. Open the app's info page, tap the three dots, choose **Allow restricted settings**, then turn on SMS in SpendSync.

The test APK is signed with React Native's public test key. Use it for testing only.

## Work on it

Needs Node 22, JDK 17 and Android Studio.

```
npm install
cp .env.example .env
npm run check        # types and tests
npm run android      # builds and installs on a connected phone
```

Expo Go will not work, because the app has its own Kotlin code.

## Where things are

| Path | What |
| --- | --- |
| `src/core` | Parsing, duplicates, linking, analytics, assistant, export, backup. No phone code, fully testable |
| `src/data` | Database layout and storage |
| `src/services` | SMS, alerts, mail, exchange rates, reminders, background sync |
| `src/screens`, `src/ui` | Screens and design system |
| `modules/spendsync-native` | Kotlin: SMS inbox, SMS receiver, notification listener, encrypted queue |
| `server` | Optional AI proxy. Not needed |
| `docs` | Architecture, integrations, privacy policy draft, Google Play checklist, sample messages |

## Release build

Create a private signing key, then set it up in `android/app/build.gradle` after `npx expo prebuild`, or use EAS Build. Build with `./gradlew bundleRelease`. Follow `docs/PLAY_CHECKLIST.md` first.

## Known limits

- Bank wording varies and changes. The parser was tested on synthetic messages only. Real messages from your banks are needed to tune it: use **Data sources > Try a message**.
- iOS does not let apps read SMS or other apps' notifications. Email and manual entry can work there.
- Cash withdrawals count as spending unless you turn that off in Settings.
