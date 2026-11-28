#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
sdk="${ANDROID_SDK_ROOT:-${ANDROID_HOME:-}}"
tools="${LEONIDA_ANDROID_TOOLS:-$sdk/build-tools/35.0.0}"
platform="${LEONIDA_ANDROID_JAR:-$sdk/platforms/android-35/android.jar}"
out="${1:-$root/dist/Leonida-Atlas.apk}"
assets="$root/app/src/main/assets"
if [[ ! -f "$platform" || ! -x "$tools/aapt2" ]]; then
    echo "Установи платформу Android 35 и Build Tools 35.0.0." >&2
    exit 1
fi
if [[ ! -s "$assets/catalog.json" || ! -s "$assets/tiles/0/0,1,1.webp" ]]; then
    echo "Сначала подготовь каталог и тайлы." >&2
    exit 1
fi

tmp="$(mktemp -d -t leonida-build.XXXXXXXX)"
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/classes" "$tmp/dex" "$(dirname "$out")"
"$tools/aapt2" compile --dir "$root/app/src/main/res" -o "$tmp/resources.zip"
"$tools/aapt2" link -I "$platform" --manifest "$root/app/src/main/AndroidManifest.xml" \
    -A "$assets" -o "$tmp/unsigned.apk" "$tmp/resources.zip"
find "$root/app/src/main/java" -name '*.java' -print0 |
    xargs -0 javac -encoding UTF-8 --release 8 -cp "$platform" -d "$tmp/classes"
jar --create --file "$tmp/classes.jar" -C "$tmp/classes" .
"$tools/d8" --release --min-api 26 --lib "$platform" --output "$tmp/dex" "$tmp/classes.jar"
python3 - "$tmp/unsigned.apk" "$tmp/dex" <<'PY'
import sys
import zipfile
from pathlib import Path
with zipfile.ZipFile(sys.argv[1], "a", compression=zipfile.ZIP_DEFLATED) as apk:
    for dex in sorted(Path(sys.argv[2]).glob("classes*.dex")):
        apk.write(dex, dex.name)
PY
"$tools/zipalign" -f -p 4 "$tmp/unsigned.apk" "$tmp/aligned.apk"

store="${LEONIDA_KEYSTORE:-$tmp/atlas.p12}"
if [[ ! -f "$store" ]]; then
    if [[ -n "${LEONIDA_KEYSTORE:-}" ]]; then
        echo "Указанный файл подписи отсутствует." >&2
        exit 1
    fi
    export LEONIDA_KEY_PASSWORD="$(openssl rand -hex 20)"
    keytool -genkeypair -keystore "$store" -storetype PKCS12 -alias leonida \
        -storepass:env LEONIDA_KEY_PASSWORD -keyalg RSA -keysize 2048 -validity 10000 \
        -dname "CN=Leonida Atlas" >/dev/null 2>&1
fi
: "${LEONIDA_KEY_PASSWORD:?Укажи пароль ключа в LEONIDA_KEY_PASSWORD.}"
"$tools/apksigner" sign --ks "$store" --ks-key-alias "${LEONIDA_KEY_ALIAS:-leonida}" \
    --ks-pass env:LEONIDA_KEY_PASSWORD --v4-signing-enabled false --out "$out" "$tmp/aligned.apk"
"$tools/apksigner" verify --verbose "$out"
"$tools/aapt2" dump badging "$out" | sed -n '1,5p'
