const { withAppBuildGradle } = require('expo/config-plugins');

const marker = '// Bodytracker: optional modern Ninja for long Windows paths';
module.exports = function withWindowsBuildTools(config) {
  return withAppBuildGradle(config, (mod) => {
    if (mod.modResults.language !== 'groovy') throw new Error('Bodytracker requires a Groovy app build file.');
    if (!mod.modResults.contents.includes(marker)) {
      mod.modResults.contents += `
${marker}
if (findProperty('bodytracker.ninjaPath')) {
    android.defaultConfig.externalNativeBuild.cmake.arguments(
        "-DCMAKE_MAKE_PROGRAM=" + findProperty('bodytracker.ninjaPath')
    )
}
`;
    }
    return mod;
  });
};
