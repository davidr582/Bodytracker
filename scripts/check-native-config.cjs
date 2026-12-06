// Generate Android in a disposable directory so verification never rewrites the app workspace.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'bodytracker-native-check-'));
for (const file of ['package.json', 'package-lock.json']) fs.copyFileSync(path.join(root, file), path.join(temporary, file));
for (const directory of ['plugins', 'assets']) fs.cpSync(path.join(root, directory), path.join(temporary, directory), { recursive: true });
fs.symlinkSync(path.join(root, 'node_modules'), path.join(temporary, 'node_modules'), process.platform === 'win32' ? 'junction' : 'dir');
const config = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8'));
config.expo.android.package = 'dev.bodytracker.configcheck';
config.expo.ios.bundleIdentifier = 'dev.bodytracker.configcheck';
fs.writeFileSync(path.join(temporary, 'app.json'), JSON.stringify(config, null, 2));
const cli = path.join(path.dirname(require.resolve('expo/package.json')), 'bin/cli');
const result = spawnSync(process.execPath, [cli, 'prebuild', '--platform', 'android', '--no-install'], {
  cwd: temporary, env: { ...process.env, CI: '1', EXPO_NO_TELEMETRY: '1', EXPO_NO_GIT_STATUS: '1' }, encoding: 'utf8',
});
process.stdout.write(result.stdout ?? '');
process.stderr.write(result.stderr ?? '');
if (result.error) throw result.error;
assert.equal(result.status, 0, 'Native project generation failed');
const main = path.join(temporary, 'android/app/src/main');
const manifest = fs.readFileSync(path.join(main, 'AndroidManifest.xml'), 'utf8');
assert.match(manifest, /android:allowBackup="false"/);
assert.match(manifest, /android:fullBackupContent="@xml\/bodytracker_backup_rules"/);
assert.match(manifest, /android:dataExtractionRules="@xml\/bodytracker_extraction_rules"/);
const plugin = require('../plugins/withLocalOnlyStorage');
assert.equal(fs.readFileSync(path.join(main, 'res/xml/bodytracker_backup_rules.xml'), 'utf8'), plugin.legacyRules);
assert.equal(fs.readFileSync(path.join(main, 'res/xml/bodytracker_extraction_rules.xml'), 'utf8'), plugin.extractionRules);
console.log(`Native Android configuration verified. Generated files: ${temporary}`);
