#!/bin/sh
# Build "K2 Boot Screen Maker.app" into mac/build. Needs Node and Xcode's
# command line tools.   sh mac/build.sh [extra swiftc options]
set -eu
cd "$(dirname "$0")/.."
npm run build
APP="mac/build/K2 Boot Screen Maker.app"
rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
cp mac/Info.plist "$APP/Contents/"
cp -R dist "$APP/Contents/Resources/web"
swiftc -O -target "$(uname -m)-apple-macos14.0" "$@" mac/main.swift -o "$APP/Contents/MacOS/K2BootScreenMaker"
SET=mac/build/AppIcon.iconset
rm -rf "$SET"
mkdir "$SET"
for size in 16 32 128 256 512; do
    sips -s format png -z $size $size mac/icon.svg --out "$SET/icon_${size}x${size}.png" >/dev/null
    sips -s format png -z $((size * 2)) $((size * 2)) mac/icon.svg --out "$SET/icon_${size}x${size}@2x.png" >/dev/null
done
iconutil -c icns "$SET" -o "$APP/Contents/Resources/AppIcon.icns"
rm -rf "$SET"
codesign --force --sign - "$APP"
echo "Built $APP"
