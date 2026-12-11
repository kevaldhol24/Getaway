# Android app (Hightail)

The Android app is the web game wrapped by Capacitor. Nothing Android lives in git except the settings that make it:

| File | What |
| --- | --- |
| `capacitor.config.json` | App id (`com.kditlabs.hightail`), app name, launch colour |
| `tools/android/patch.mjs` | Turns Capacitor's stock project into ours: landscape lock, full screen, version, signing |
| `tools/android/MainActivity.java` | Full screen (bars hidden, swipe to peek), drawn under the notch, screen kept awake |
| `tools/android/res/` | Optional: app icon (`mipmap-*` folders). When present it replaces Capacitor's default icon |
| `.github/workflows/android-release.yml` | Builds the APK and AAB in GitHub Actions |

The `android/` folder is made fresh in every build (`npm run android` locally, Node 24+) and is git-ignored.

## Getting a build

Push to the `release` branch (or Actions → Android release → Run workflow). About 5-8 minutes later:

- On `release`: a GitHub Release **Android vX.Y.Z** with `hightail-X.Y.Z.apk` (install on a phone) and
  `hightail-X.Y.Z.aab` (upload to Google Play).
- Every run: the same files as a run artifact (Actions → the run → Artifacts), kept 14 days.

Version: `versionName` is `package.json`'s version; `versionCode` is major×10000 + minor×100 + patch (0.45.0 → 4500).
Google Play needs a higher code for every upload, so bump the version before each Play build.

**The app id `com.kditlabs.hightail` can't change after the first Play upload.** The game's name is Hightail
(Keval, 11 Dec 2026).

## Signing (upload key)

Google Play App Signing holds the real app key; we sign with an **upload key**. If the upload key is lost or leaked,
Google can reset it from the Play Console (App integrity → Upload key reset), so it's not a disaster, but keep a backup.

The workflow reads four repo secrets (GitHub → repo → Settings → Secrets and variables → Actions → New repository
secret):

| Secret | Value |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | The keystore file as base64 text (one long line) |
| `ANDROID_KEYSTORE_PASSWORD` | Keystore password |
| `ANDROID_KEY_ALIAS` | Key alias (`upload`) |
| `ANDROID_KEY_PASSWORD` | Key password (same as the keystore password for a PKCS12 keystore) |

Without `ANDROID_KEYSTORE_BASE64` the build still runs: debug-signed APK (installs for testing, not for Play) and an
unsigned AAB.

The upload key was made on 11 Dec 2026 (`hightail-upload.jks`, alias `upload`); Keval keeps the file and its passwords.
Making a new one (one command, anywhere with Java, e.g. a GitHub Codespace on this repo):

```sh
keytool -genkeypair -v -keystore hightail-upload.jks -storetype PKCS12 -alias upload -keyalg RSA -keysize 2048 \
  -validity 10000 -dname "CN=KDIT Labs, O=KDIT Labs" && base64 -w0 hightail-upload.jks > hightail-upload.b64.txt
```

Never commit the `.jks` (git-ignored) or the passwords.

Switching from a debug APK to a signed one on the same phone needs an uninstall first (different signature).
