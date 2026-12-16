#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
node build.mjs
tools=${BUILD_TOOLS:-$ANDROID_HOME/build-tools/35.0.0}
platform=${ANDROID_JAR:-$ANDROID_HOME/platforms/android-35/android.jar}
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir "$work/classes"
"$tools/aapt2" compile --dir android/res -o "$work/res.zip"
"$tools/aapt2" link -o "$work/base.apk" -I "$platform" --manifest android/AndroidManifest.xml -A dist "$work/res.zip"
if [[ -n ${ECJ:-} ]]; then
 java -jar "$ECJ" -proc:none -1.8 -bootclasspath "$platform:$tools/core-lambda-stubs.jar" -d "$work/classes" android/MainActivity.java android/BookScan.java
else
 javac -source 8 -target 8 -bootclasspath "$platform:$tools/core-lambda-stubs.jar" -d "$work/classes" android/MainActivity.java android/BookScan.java
fi
"$tools/d8" --lib "$platform" --min-api 26 --output "$work" "$work"/classes/com/covenantdevs/witchreader/*.class
(cd "$work" && zip -q base.apk classes.dex)
"$tools/zipalign" -f 4 "$work/base.apk" "$work/aligned.apk"
key=${WR_KEY:-$HOME/.android/witchreader-debug.jks}
if [[ -n ${WR_KEY:-} ]]; then
 [[ -s "$key" && -n ${WR_PASS:-} ]] || { echo "Falta la clave o la contraseña de firma" >&2; exit 1; }
elif [[ ! -f "$key" ]]; then
 mkdir -p "$(dirname "$key")"
 keytool -genkeypair -alias witchreader -keystore "$key" -storepass android -keypass android -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=WitchReader Debug"
fi
export WR_PASS=${WR_PASS:-android}
"$tools/apksigner" sign --ks "$key" --ks-pass env:WR_PASS --out WitchReader.apk "$work/aligned.apk"
"$tools/apksigner" verify --verbose WitchReader.apk
