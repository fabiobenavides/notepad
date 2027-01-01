import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { APP_ID, buildVersion, setBuildVersion } from './versioning.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const www = join(here, 'www');
const android = join(here, 'android');
const nativePublic = join(android, 'app', 'src', 'main', 'assets', 'public');
const apk = join(android, 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk');
// Only runtime files are copied, never the entire checkout or local data.
const assets = ['index.html','app.mjs','model.mjs','attachments.mjs','rich.mjs','reminders.mjs','sharing.mjs','sw.js','style.css','manifest.webmanifest','apple-touch-icon.png','icon-192.png','icon-512.png','maskable-512.png'];

function run(command, args, cwd=here) {
  const result = spawnSync(command, args, { cwd, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw Error(command + ' exited with ' + result.status);
}
function stage() {
  rmSync(www, { recursive: true, force: true });
  mkdirSync(www, { recursive: true });
  for (const file of assets) copyFileSync(join(root, file), join(www, file));
  const cfg = JSON.parse(readFileSync(join(here, 'capacitor.config.json'), 'utf8'));
  assert.equal(cfg.appId, APP_ID, 'The installed application ID cannot change');
  assert.equal(cfg.webDir, 'www');
  assert.ok(!cfg.server?.url, 'The APK must start from packaged assets, not a remote server');
  console.log('Staged ' + assets.length + ' local runtime files');
}
function icon() {
  const res = join(android, 'app', 'src', 'main', 'res', 'drawable-nodpi');
  mkdirSync(res, {recursive:true});
  copyFileSync(join(www, 'icon-512.png'), join(res, 'notepad_icon.png'));
  const path = join(android, 'app', 'src', 'main', 'AndroidManifest.xml');
  let manifest = readFileSync(path, 'utf8');
  for (const name of ['icon', 'roundIcon']) {
    const attr = new RegExp('android:' + name + '="[^"]+"');
    assert.match(manifest, attr);
    manifest = manifest.replace(attr, 'android:' + name + '="@drawable/notepad_icon"');
  }
  writeFileSync(path, manifest);
}
function shareTarget() {
  const main = join(android, 'app', 'src', 'main');
  const java = join(main, 'java', 'dev', 'fabesa', 'notepad');
  const manifestPath = join(main, 'AndroidManifest.xml');
  const filter = [
    '            <intent-filter>',
    '                <action android:name="android.intent.action.SEND" />',
    '                <category android:name="android.intent.category.DEFAULT" />',
    '                <data android:mimeType="text/plain" />',
    '            </intent-filter>',
  ].join('\n');
  let manifest = readFileSync(manifestPath, 'utf8');
  const activity = /<activity\b[^>]*android:name="\.MainActivity"[^>]*>[\s\S]*?<\/activity>/;
  assert.match(manifest, activity);
  const previous = manifest.match(activity)[0];
  assert.match(previous, /android:exported="true"/);
  assert.match(previous, /android:launchMode="singleTask"/);
  if (!previous.includes(filter)) {
    assert.ok(!previous.includes('android.intent.action.SEND'), 'Unexpected existing share filter');
    manifest = manifest.replace(activity, block => block.replace('</activity>', filter + '\n        </activity>'));
    writeFileSync(manifestPath, manifest);
  }
  const receiver = [
    '        <receiver android:name=".NoteReminderReceiver" android:exported="false">',
    '            <intent-filter>',
    '                <action android:name="android.intent.action.BOOT_COMPLETED" />',
    '                <action android:name="android.intent.action.MY_PACKAGE_REPLACED" />',
    '            </intent-filter>',
    '        </receiver>'
  ].join('\n');
  if (!manifest.includes('android:name=".NoteReminderReceiver"')) {
    assert.match(manifest, /<\/application>/);
    manifest = manifest.replace('</application>', receiver + '\n    </application>');
  }
  const cameraQuery = '<intent><action android:name="android.media.action.IMAGE_CAPTURE" /></intent>';
  if (!manifest.includes('android.media.action.IMAGE_CAPTURE')) {
    if (manifest.includes('</queries>')) manifest = manifest.replace('</queries>', cameraQuery + '\n    </queries>');
    else manifest = manifest.replace('</manifest>', '    <queries>' + cameraQuery + '</queries>\n</manifest>');
  }
  for (const permission of ['android.permission.POST_NOTIFICATIONS','android.permission.RECEIVE_BOOT_COMPLETED']) {
    if (!manifest.includes('android:name="' + permission + '"')) manifest=manifest.replace('</manifest>', '    <uses-permission android:name="' + permission + '" />\n</manifest>');
  }
  writeFileSync(manifestPath, manifest);
  mkdirSync(java, { recursive: true });
  for (const name of ['MainActivity.java', 'SharedNotePlugin.java','NoteReminderReceiver.java','NoteRemindersPlugin.java']) {
    copyFileSync(join(here, 'native', name), join(java, name));
  }
}
const flag = process.argv[2];
assert.ok(flag === undefined || flag === '--stage' || flag === '--build');
const releaseRun = process.env.NOTEPAD_RELEASE_RUN_NUMBER;
assert.ok(releaseRun === undefined || flag === undefined, 'Release versions must be prepared separately from debug builds');
const version = buildVersion(releaseRun);
stage();
if (flag !== '--stage') {
  const cap = join(here, 'node_modules', '@capacitor', 'cli', 'bin', 'capacitor');
  if (!existsSync(android)) run(process.execPath, [cap, 'add', 'android']);
  run(process.execPath, [cap, 'sync', 'android']);
  icon();
  shareTarget();
  const gradlePath = join(android, 'app', 'build.gradle');
  writeFileSync(gradlePath, setBuildVersion(readFileSync(gradlePath, 'utf8'), version));
  console.log('Android version ' + version.name + ' (code ' + version.code + ')');
  for (const file of assets) assert.deepEqual(readFileSync(join(nativePublic, file)), readFileSync(join(www, file)), file);
  console.log('All runtime files copied into the native application.');
  if (flag === '--build') {
    if (process.platform === 'win32') run('cmd.exe', ['/d', '/c', 'gradlew.bat', 'assembleDebug'], android);
    else run('bash', ['gradlew', 'assembleDebug'], android);
    assert.ok(existsSync(apk), 'APK not found');
    console.log('APK: ' + apk);
  }
}
