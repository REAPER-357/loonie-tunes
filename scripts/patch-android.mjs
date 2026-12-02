// Applies the Android-side pieces this app needs after `cap add` / `cap sync`. Safe to re-run: it only
// adds what is missing and rewrites a file only when its content changed.
//   - copies native/android/*.java (media controls plugin, playback service, MainActivity)
//   - adds permissions, the "Music App" and "Open with" intent filters, and the playback service to the manifest
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const androidDir = path.join(root, 'android');
const config = JSON.parse(readFileSync(path.join(root, 'capacitor.config.json'), 'utf8'));
const appId = config.appId;

if (!existsSync(path.join(androidDir, 'app', 'src', 'main'))) {
  console.error('No android/ project yet. Run: npm run android:add');
  process.exit(1);
}

const changes = [];
const writeIfChanged = (file, text, label) => {
  const old = existsSync(file) ? readFileSync(file, 'utf8') : null;
  if (old !== text) {
    writeFileSync(file, text);
    changes.push(label);
  }
};

// ---- 1) Java sources
const javaDir = path.join(androidDir, 'app', 'src', 'main', 'java', ...appId.split('.'));
mkdirSync(javaDir, { recursive: true });
const nativeDir = path.join(root, 'native', 'android');
for (const name of readdirSync(nativeDir).filter((n) => n.endsWith('.java'))) {
  let src = readFileSync(path.join(nativeDir, name), 'utf8').replace(/\r\n/g, '\n');
  src = src.replace(/^package\s+[\w.]+;/m, 'package ' + appId + ';');
  writeIfChanged(path.join(javaDir, name), src, 'java: ' + name);
}

// ---- 2) AndroidManifest.xml
const manifestPath = path.join(androidDir, 'app', 'src', 'main', 'AndroidManifest.xml');
let m = readFileSync(manifestPath, 'utf8').replace(/\r\n/g, '\n');

const permissions = [
  '<uses-permission android:name="android.permission.INTERNET" />',
  '<uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />',
  '<uses-permission android:name="android.permission.READ_MEDIA_AUDIO" />',
  '<uses-permission android:name="android.permission.READ_MEDIA_IMAGES" />',
  '<uses-permission android:name="android.permission.FOREGROUND_SERVICE" />',
  '<uses-permission android:name="android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK" />',
  '<uses-permission android:name="android.permission.WAKE_LOCK" />',
  '<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />',
];
const missingPerms = permissions.filter((p) => !m.includes(p.match(/android:name="([^"]+)"/)[1]));
if (missingPerms.length) {
  const block = missingPerms.map((p) => '    ' + p).join('\n') + '\n\n';
  m = m.replace(/(\n?)([ \t]*)<application/, (all, nl, ind) => '\n' + block + ind + '<application');
  changes.push('manifest: ' + missingPerms.length + ' permission(s)');
}

const musicFilter = `
            <!-- Lets the app appear in Settings > Default apps > Music App -->
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.APP_MUSIC" />
                <category android:name="android.intent.category.DEFAULT" />
            </intent-filter>
`;
const viewFilter = `
            <!-- "Open with" for audio files -->
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="content" />
                <data android:scheme="file" />
                <data android:mimeType="audio/*" />
                <data android:mimeType="application/ogg" />
            </intent-filter>
`;
const insertBeforeActivityEnd = (xml, block) => {
  const at = xml.indexOf('MainActivity');
  const end = at < 0 ? -1 : xml.indexOf('</activity>', at);
  if (end < 0) {
    console.error('Could not find MainActivity in AndroidManifest.xml');
    process.exit(1);
  }
  return xml.slice(0, end).replace(/\s*$/, '\n') + block + '        ' + xml.slice(end);
};
if (!m.includes('android.intent.category.APP_MUSIC')) {
  m = insertBeforeActivityEnd(m, musicFilter);
  changes.push('manifest: Music App intent filter');
}
if (!m.includes('android:mimeType="audio/*"')) {
  m = insertBeforeActivityEnd(m, viewFilter);
  changes.push('manifest: "Open with" audio filter');
}
if (!m.includes('MediaPlaybackService')) {
  const service = `        <!-- Media playback service: notification, lock screen and quick-settings controls -->
        <service
            android:name=".MediaPlaybackService"
            android:exported="false"
            android:foregroundServiceType="mediaPlayback" />

    `;
  m = m.replace(/[ \t]*<\/application>/, () => '\n' + service + '</application>');
  changes.push('manifest: playback service');
}
writeIfChanged(manifestPath, m, 'manifest saved');

console.log(changes.length ? 'patch-android: ' + changes.join('; ') : 'patch-android: already up to date');
