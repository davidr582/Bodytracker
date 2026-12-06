$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)

if (-not $env:ANDROID_HOME) {
    $sdkDirectory = Join-Path $env:LOCALAPPDATA 'Android\Sdk'
    if (-not (Test-Path -LiteralPath $sdkDirectory)) {
        throw 'Android SDK fehlt. Android Studio installieren und ANDROID_HOME setzen.'
    }
    $env:ANDROID_HOME = $sdkDirectory
}
if (-not (Get-Command java -ErrorAction SilentlyContinue) -and -not $env:JAVA_HOME) {
    throw 'Java JDK fehlt. Ein mit Gradle kompatibles JDK installieren und JAVA_HOME setzen.'
}
$env:EXPO_NO_TELEMETRY = '1'
$env:CI = '1'
$env:NODE_ENV = 'production'

# SDK CMake 3.22 ships Ninja 1.10, which rejects long codegen paths on Windows.
# Keep the compatible tool in this project instead of replacing shared SDK tools.
$ninjaDirectory = Join-Path (Get-Location) '.tools\ninja-1.13.2'
$ninjaExecutable = Join-Path $ninjaDirectory 'ninja.exe'
if (-not (Test-Path -LiteralPath $ninjaExecutable)) {
    New-Item -ItemType Directory -Force -Path $ninjaDirectory | Out-Null
    $ninjaArchive = Join-Path $ninjaDirectory 'ninja-win.zip'
    & curl.exe --fail --silent --show-error --location --retry 2 --connect-timeout 15 --max-time 120 --output $ninjaArchive 'https://github.com/ninja-build/ninja/releases/download/v1.13.2/ninja-win.zip'
    if ($LASTEXITCODE -ne 0) { throw 'Ninja-Download fehlgeschlagen.' }
    $expectedHash = '07fc8261b42b20e71d1720b39068c2e14ffcee6396b76fb7a795fb460b78dc65'
    if ((Get-FileHash -LiteralPath $ninjaArchive -Algorithm SHA256).Hash -ne $expectedHash) {
        throw 'Ninja-Pruefsumme stimmt nicht ueberein.'
    }
    Expand-Archive -LiteralPath $ninjaArchive -DestinationPath $ninjaDirectory -Force
}
$ninjaGradlePath = $ninjaExecutable.Replace('\', '/')

# Regenerate through Expo plugins so native privacy settings stay in sync.
& npx.cmd expo prebuild --platform android --no-install --no-clean
if ($LASTEXITCODE -ne 0) { throw 'Expo Prebuild fehlgeschlagen.' }

Push-Location android
try {
    # The Expo template signs this local test APK with its development key.
    # Release bundles JS/assets, so the installed app needs no Metro server.
    & .\gradlew.bat :app:assembleRelease --no-daemon --console=plain --max-workers=2 '-Dorg.gradle.jvmargs=-Xmx4096m -XX:MaxMetaspaceSize=1024m' "-Pbodytracker.ninjaPath=$ninjaGradlePath"
    if ($LASTEXITCODE -ne 0) { throw 'Android-Build fehlgeschlagen.' }
} finally {
    Pop-Location
}

$apkSource = 'android\app\build\outputs\apk\release\app-release.apk'
if (-not (Test-Path -LiteralPath $apkSource)) { throw 'Build lieferte keine APK.' }
New-Item -ItemType Directory -Force -Path dist | Out-Null
Copy-Item -LiteralPath $apkSource -Destination 'dist\bodytracker-test.apk' -Force
Write-Output 'Fertig: dist\bodytracker-test.apk (lokale Testsignatur, nicht fuer Store-Veroeffentlichung).'
