import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanupOrphanPhotos } from '../src/database/photoMaintenance.ts';
import plugin from '../plugins/withLocalOnlyStorage.js';

test('startup cleanup preserves referenced/pending files and rejects foreign paths', async () => {
  const removed = [];
  const result = await cleanupOrphanPhotos({ getAllAsync: async () => [
    { relative_path: 'progress/kept.jpg' }, { relative_path: 'progress/pending.jpg' },
  ] }, {
    list: () => ['progress/kept.jpg', 'progress/pending.jpg', 'progress/orphan.jpg', '../outside.jpg', 'progress/../outside.jpg', 'progress/readme.txt', 'progress/nested/file.jpg'],
    remove: (path) => removed.push(path),
  });
  assert.deepEqual(removed, ['progress/orphan.jpg']);
  assert.deepEqual(result, { removed: 1, failed: 0 });
});

test('database failure cannot trigger deletion and file failures do not stop later cleanup', async () => {
  await assert.rejects(cleanupOrphanPhotos({ getAllAsync: async () => { throw new Error('db unavailable'); } }, {
    list: () => { throw new Error('must not enumerate'); }, remove: () => assert.fail('must not delete'),
  }), /db unavailable/);
  const removed = [];
  const result = await cleanupOrphanPhotos({ getAllAsync: async () => [] }, {
    list: () => ['progress/locked.jpg', 'progress/orphan.jpg'],
    remove: (path) => { if (path.includes('locked')) throw new Error('locked'); removed.push(path); },
  });
  assert.deepEqual(result, { removed: 1, failed: 1 });
  assert.deepEqual(removed, ['progress/orphan.jpg']);
});

test('iOS exclusion runs before React startup, is idempotent and rejects unknown templates', () => {
  const source = `import Expo
class AppDelegate: ExpoAppDelegate {
  public override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    factory.startReactNative()
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }
}`;
  const result = plugin.protectIosDocuments(source);
  assert.ok(result.indexOf('values.isExcludedFromBackup = true') < result.indexOf('factory.startReactNative()'));
  assert.match(result, /verified.isExcludedFromBackup == true/);
  assert.match(result, /import Foundation/);
  assert.equal(plugin.protectIosDocuments(result), result);
  assert.throws(() => plugin.protectIosDocuments('unsupported'), /unsupported/);
});

test('Android excludes app storage from cloud backups and device transfers', () => {
  for (const section of ['cloud-backup', 'device-transfer']) {
    const contents = plugin.extractionRules.match(new RegExp(`<${section}>([\\s\\S]*?)</${section}>`))?.[1];
    assert.ok(contents);
    for (const domain of ['root', 'file', 'database', 'sharedpref', 'external', 'device_root', 'device_file', 'device_database', 'device_sharedpref']) {
      assert.ok(contents.includes(`<exclude domain="${domain}" path="." />`));
      assert.ok(plugin.legacyRules.includes(`<exclude domain="${domain}" path="." />`));
    }
  }
});
