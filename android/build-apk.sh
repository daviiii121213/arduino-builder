#!/usr/bin/env bash
# Monta o APK sem Gradle, com as ferramentas do Android SDK (build-tools + platform).
# Uso: ANDROID_HOME=... bash android/build-apk.sh <index.html> <saida.apk>
set -euo pipefail
HTML="$1"; OUT="$2"
BT="$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)"
PLAT="$ANDROID_HOME/platforms/android-34/android.jar"
W="$(mktemp -d)"
mkdir -p "$W/assets" "$W/classes" "$W/compiled"
cp "$HTML" "$W/assets/index.html"
"$BT/aapt2" compile --dir android/res -o "$W/compiled/res.zip"
"$BT/aapt2" link -o "$W/base.apk" -I "$PLAT" --manifest android/AndroidManifest.xml -A "$W/assets" "$W/compiled/res.zip"
javac --release 11 -classpath "$PLAT" -d "$W/classes" $(find android/src -name '*.java')
"$BT/d8" --min-api 24 --lib "$PLAT" --output "$W" $(find "$W/classes" -name '*.class')
(cd "$W" && zip -q -j base.apk classes.dex)
"$BT/zipalign" -f -p 4 "$W/base.apk" "$W/aligned.apk"
# Chave de assinatura de demonstração (instalação direta, fora da Play Store).
keytool -genkeypair -keystore "$W/key.jks" -alias plu -keyalg RSA -keysize 2048 -validity 10000 \
  -storepass plu12345 -keypass plu12345 -dname "CN=PERSONAL LIFE ULTRA, O=Projeto, C=BR" >/dev/null 2>&1
"$BT/apksigner" sign --ks "$W/key.jks" --ks-pass pass:plu12345 --key-pass pass:plu12345 --out "$OUT" "$W/aligned.apk"
"$BT/apksigner" verify "$OUT"
echo "APK gerado: $OUT ($(du -h "$OUT" | cut -f1))"
