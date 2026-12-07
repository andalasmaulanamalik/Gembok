/**
 * Config plugin: build release Android ditandatangani dengan keystore milik proyek.
 *
 * Membaca credentials/keystore.properties (di-ignore git):
 *   storeFile=gembok-release.keystore
 *   storePassword=…
 *   keyAlias=…
 *   keyPassword=…
 *
 * Jika file itu tidak ada, build release TIDAK diam-diam memakai kunci debug:
 * hasilnya APK tanpa tanda tangan (app-release-unsigned.apk), supaya kelihatan.
 */
const { withAppBuildGradle } = require('expo/config-plugins');

const MARKER = '// gembok-release-signing';

const HEADER = `${MARKER}
def gembokKeystoreFile = rootProject.file('../credentials/keystore.properties')
def gembokKeystore = new Properties()
if (gembokKeystoreFile.exists()) {
    gembokKeystoreFile.withInputStream { gembokKeystore.load(it) }
}
`;

const RELEASE_CONFIG = `
        release {
            if (gembokKeystoreFile.exists()) {
                storeFile rootProject.file('../credentials/' + gembokKeystore['storeFile'])
                storePassword gembokKeystore['storePassword']
                keyAlias gembokKeystore['keyAlias']
                keyPassword gembokKeystore['keyPassword']
            }
        }`;

function applySigning(gradle) {
  if (gradle.includes(MARKER)) return gradle;

  if (!/\nandroid \{/.test(gradle)) throw new Error('withReleaseSigning: blok android {} tidak ditemukan');
  gradle = gradle.replace(/\nandroid \{/, `\n${HEADER}\nandroid {`);

  if (!/signingConfigs \{/.test(gradle)) throw new Error('withReleaseSigning: blok signingConfigs tidak ditemukan');
  gradle = gradle.replace(/signingConfigs \{/, `signingConfigs {${RELEASE_CONFIG}`);

  // Ganti signingConfig di buildTypes.release (bukan di buildTypes.debug).
  const releaseBlock = /(buildTypes \{[\s\S]*?release \{[\s\S]*?)signingConfig signingConfigs\.debug/;
  if (!releaseBlock.test(gradle)) throw new Error('withReleaseSigning: signingConfig release tidak ditemukan');
  gradle = gradle.replace(releaseBlock, '$1signingConfig signingConfigs.release');
  return gradle;
}

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    if (cfg.modResults.language !== 'groovy') throw new Error('withReleaseSigning: hanya mendukung build.gradle (Groovy)');
    cfg.modResults.contents = applySigning(cfg.modResults.contents);
    return cfg;
  });
};

module.exports.applySigning = applySigning;
