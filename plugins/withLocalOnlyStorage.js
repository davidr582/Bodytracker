const { withAndroidManifest, withAppDelegate, withDangerousMod } = require('expo/config-plugins');
const fs = require('node:fs/promises');
const path = require('node:path');

const domains = ['root', 'file', 'database', 'sharedpref', 'external', 'device_root', 'device_file', 'device_database', 'device_sharedpref'];
const exclusions = domains.map((domain) => `    <exclude domain="${domain}" path="." />`).join('\n');
const legacyRules = `<?xml version="1.0" encoding="utf-8"?>\n<full-backup-content>\n${exclusions}\n</full-backup-content>\n`;
const extractionRules = `<?xml version="1.0" encoding="utf-8"?>\n<data-extraction-rules>
  <cloud-backup>\n${exclusions}\n  </cloud-backup>
  <device-transfer>\n${exclusions}\n  </device-transfer>
</data-extraction-rules>\n`;

const marker = '// Bodytracker: exclude private documents from OS backups';
function protectIosDocuments(contents) {
  if (contents.includes(marker)) return contents;
  const launch = /(\b(?:override\s+)?func application\([^{}]*didFinishLaunchingWithOptions[^{}]*\)\s*->\s*Bool\s*\{)/;
  if (!launch.test(contents)) throw new Error('Local-only storage: unsupported Swift AppDelegate launch method.');
  const guard = `
    ${marker}
    // Expo SQLite and progress photos both live beneath Documents.
    // Run before React starts; do not create private data without this flag.
    do {
      var documents = try FileManager.default.url(
        for: .documentDirectory, in: .userDomainMask,
        appropriateFor: nil, create: true
      )
      var values = URLResourceValues()
      values.isExcludedFromBackup = true
      try documents.setResourceValues(values)
      let verified = try documents.resourceValues(forKeys: [.isExcludedFromBackupKey])
      guard verified.isExcludedFromBackup == true else {
        fatalError("Bodytracker cannot apply its local-only storage policy.")
      }
    } catch {
      fatalError("Bodytracker cannot apply its local-only storage policy.")
    }
`;
  let result = contents.replace(launch, `$1${guard}`);
  if (!/^import Foundation\s*$/m.test(result)) result = `import Foundation\n${result}`;
  return result;
}

function withLocalOnlyStorage(config) {
  config = withAndroidManifest(config, (mod) => {
    const application = mod.modResults.manifest.application?.[0];
    if (!application) throw new Error('Local-only storage: Android application missing.');
    application.$['android:allowBackup'] = 'false';
    application.$['android:fullBackupContent'] = '@xml/bodytracker_backup_rules';
    application.$['android:dataExtractionRules'] = '@xml/bodytracker_extraction_rules';
    return mod;
  });
  config = withDangerousMod(config, ['android', async (mod) => {
    const directory = path.join(mod.modRequest.platformProjectRoot, 'app/src/main/res/xml');
    await fs.mkdir(directory, { recursive: true });
    await fs.writeFile(path.join(directory, 'bodytracker_backup_rules.xml'), legacyRules);
    await fs.writeFile(path.join(directory, 'bodytracker_extraction_rules.xml'), extractionRules);
    return mod;
  }]);
  return withAppDelegate(config, (mod) => {
    if (mod.modResults.language !== 'swift') throw new Error('Local-only storage requires a Swift AppDelegate.');
    mod.modResults.contents = protectIosDocuments(mod.modResults.contents);
    return mod;
  });
}
module.exports = withLocalOnlyStorage;
module.exports.protectIosDocuments = protectIosDocuments;
module.exports.legacyRules = legacyRules;
module.exports.extractionRules = extractionRules;
