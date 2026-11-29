#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/../.." && pwd)"
APP_DIR="$SCRIPT_DIR/RedDotHunter.app"

echo "[1/3] Ensuring shared core bundle is up to date..."
node "$ROOT_DIR/scripts/build.mjs"

echo "[2/3] Creating macOS .app bundle structure..."
rm -rf "$APP_DIR"
mkdir -p "$APP_DIR/Contents/MacOS" "$APP_DIR/Contents/Resources"

cat > "$APP_DIR/Contents/Info.plist" << 'EOF'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleExecutable</key>
  <string>RedDotHunterMac</string>
  <key>CFBundleIdentifier</key>
  <string>com.reddot-hunter.macos</string>
  <key>CFBundleName</key>
  <string>RedDotHunter</string>
  <key>CFBundleVersion</key>
  <string>1.0.0</string>
  <key>CFBundleShortVersionString</key>
  <string>1.0.0</string>
  <key>LSUIElement</key>
  <true/>
  <key>NSScreenCaptureUsageDescription</key>
  <string>红点终结者需要屏幕录制权限以识别桌面端应用（如B站/微信）上的未读小红点位置。</string>
</dict>
</plist>
EOF

cp "$SCRIPT_DIR/overlay.html" "$APP_DIR/Contents/Resources/overlay.html"
cp "$ROOT_DIR/core/reddot-hunter.bundle.js" "$APP_DIR/Contents/Resources/reddot-hunter.bundle.js"

echo "[3/3] Compiling RedDotHunterMac.swift with swiftc..."
swiftc -O "$SCRIPT_DIR/RedDotHunterMac.swift" \
  -framework Cocoa \
  -framework WebKit \
  -framework CoreGraphics \
  -framework ScreenCaptureKit \
  -o "$APP_DIR/Contents/MacOS/RedDotHunterMac"

echo "✅ Built native macOS app: $APP_DIR"
echo "   Run with: open \"$APP_DIR\""
