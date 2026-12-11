// Turns the stock Capacitor Android project (from `npx cap add android`) into Getaway's app. Run from the repo root
// after `cap add android` / `cap sync android`; safe to run twice. The android/ folder is never committed: CI makes it
// fresh every build, so every Android setting lives here.
//
// - Landscape only (sensorLandscape: either way up), full screen, screen kept awake (MainActivity.java).
// - Charcoal launch screen instead of Capacitor's logo.
// - versionName = package.json version; versionCode = major*10000 + minor*100 + patch (0.45.0 → 4500), so every
//   version bump is a new, higher code for Google Play. ANDROID_VERSION_CODE overrides it.
// - Release signing from env vars (set by .github/workflows/android-release.yml from repo secrets):
//   ANDROID_KEYSTORE_PATH, ANDROID_KEYSTORE_PASSWORD, ANDROID_KEY_ALIAS, ANDROID_KEY_PASSWORD.
//   Without them the release build is left unsigned.
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync, cpSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const app = 'android/app';
const cap = JSON.parse(readFileSync('capacitor.config.json', 'utf8'));
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const BG = cap.android?.backgroundColor ?? '#111214';

const read = (f) => readFileSync(f, 'utf8');
/** Replaces `from` with `to` once; skips if `to` is already there (second run). Fails loudly if neither is found. */
function edit(file, from, to) {
  const text = read(file);
  if (text.includes(to)) return;
  if (!text.includes(from)) throw new Error(`patch.mjs: "${from.slice(0, 60)}" not found in ${file}`);
  writeFileSync(file, text.replace(from, to));
}

// Version
const [maj, min, pat] = pkg.version.split('.').map(Number);
const code = Number(process.env.ANDROID_VERSION_CODE) || maj * 10000 + min * 100 + pat;
let gradle = read(`${app}/build.gradle`)
  .replace(/versionCode \d+/, `versionCode ${code}`)
  .replace(/versionName "[^"]*"/, `versionName "${pkg.version}"`);

// Signing: only when the keystore env vars are set, so a build without secrets still works (unsigned release).
if (!gradle.includes('signingConfigs')) {
  gradle = gradle.replace(
    '    buildTypes {',
    `    signingConfigs {
        release {
            def ks = System.getenv('ANDROID_KEYSTORE_PATH')
            if (ks) {
                storeFile file(ks)
                storePassword System.getenv('ANDROID_KEYSTORE_PASSWORD')
                keyAlias System.getenv('ANDROID_KEY_ALIAS')
                keyPassword System.getenv('ANDROID_KEY_PASSWORD') ?: System.getenv('ANDROID_KEYSTORE_PASSWORD')
            }
        }
    }
    buildTypes {`,
  );
  gradle = gradle.replace(
    '        release {\n            minifyEnabled',
    `        release {
            if (System.getenv('ANDROID_KEYSTORE_PATH')) signingConfig signingConfigs.release
            minifyEnabled`,
  );
}
writeFileSync(`${app}/build.gradle`, gradle);

// Landscape lock
edit(`${app}/src/main/AndroidManifest.xml`, 'android:name=".MainActivity"', 'android:name=".MainActivity"\n            android:screenOrientation="sensorLandscape"');

// Launch screen: plain charcoal (Android 12+ shows the app icon on it).
const styles = `${app}/src/main/res/values/styles.xml`;
edit(
  styles,
  '<item name="android:background">@drawable/splash</item>',
  `<item name="android:background">${BG}</item>\n        <item name="windowSplashScreenBackground">${BG}</item>`,
);

// MainActivity (full screen, awake). Replaces Capacitor's, in the folder for the app id.
const javaDir = `${app}/src/main/java/${cap.appId.replaceAll('.', '/')}`;
mkdirSync(javaDir, { recursive: true });
writeFileSync(join(javaDir, 'MainActivity.java'), read(join(here, 'MainActivity.java')).replace('__APP_ID__', cap.appId));

// App icon: if the icon thread has added tools/android/res (mipmap-* folders), copy it over Capacitor's default.
const iconRes = join(here, 'res');
if (existsSync(iconRes)) {
  rmSync(`${app}/src/main/res/mipmap-anydpi-v26`, { recursive: true, force: true });
  cpSync(iconRes, `${app}/src/main/res`, { recursive: true });
}

console.log(`patch.mjs: ${cap.appId} ${pkg.version} (code ${code}), landscape, full screen, signing from env`);
