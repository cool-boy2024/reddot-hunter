/**
 * RedDot Hunter Desktop — Cross-Platform OS Mouse Click & Scroll Automation
 * Zero native C++ node-gyp dependencies:
 *  - Windows: Win32 user32.dll mouse_event via PowerShell
 *  - macOS: Quartz CoreGraphics via Python3 / swift one-liner fallback
 *  - Linux (X11): xdotool
 */
const { execFile } = require('node:child_process');

function clickAt(x, y) {
  const rx = Math.round(x);
  const ry = Math.round(y);
  const plat = process.platform;

  if (plat === 'win32') {
    const ps = `
      Add-Type -TypeDefinition @"
      using System; using System.Runtime.InteropServices;
      public class MouseOps {
        [DllImport("user32.dll")] public static extern bool SetCursorPos(int X, int Y);
        [DllImport("user32.dll")] public static extern void mouse_event(uint dwFlags, uint dx, uint dy, uint dwData, int dwExtraInfo);
      }
"@
      [MouseOps]::SetCursorPos(${rx}, ${ry});
      [MouseOps]::mouse_event(0x0002, 0, 0, 0, 0);
      Start-Sleep -Milliseconds 18;
      [MouseOps]::mouse_event(0x0004, 0, 0, 0, 0);
    `;
    execFile('powershell', ['-NoProfile', '-Command', ps], () => {});
    return;
  }

  if (plat === 'darwin') {
    const swiftCode = `
      import CoreGraphics
      let pt = CGPoint(x: ${rx}, y: ${ry})
      CGEvent(mouseEventSource: nil, mouseType: .mouseMoved, mouseCursorPosition: pt, mouseButton: .left)?.post(tap: .cghidEventTap)
      CGEvent(mouseEventSource: nil, mouseType: .leftMouseDown, mouseCursorPosition: pt, mouseButton: .left)?.post(tap: .cghidEventTap)
      CGEvent(mouseEventSource: nil, mouseType: .leftMouseUp, mouseCursorPosition: pt, mouseButton: .left)?.post(tap: .cghidEventTap)
    `;
    execFile('swift', ['-e', swiftCode], () => {});
    return;
  }

  // Linux X11
  execFile('xdotool', ['mousemove', String(rx), String(ry), 'click', '1'], () => {});
}

function scrollAt(x, y, deltaY) {
  const rx = Math.round(x);
  const ry = Math.round(y);
  const dy = Math.round(deltaY);
  const plat = process.platform;

  if (plat === 'win32') {
    const ps = `
      Add-Type -TypeDefinition @"
      using System; using System.Runtime.InteropServices;
      public class WheelOps {
        [DllImport("user32.dll")] public static extern bool SetCursorPos(int X, int Y);
        [DllImport("user32.dll")] public static extern void mouse_event(uint dwFlags, uint dx, uint dy, int dwData, int dwExtraInfo);
      }
"@
      [WheelOps]::SetCursorPos(${rx}, ${ry});
      [WheelOps]::mouse_event(0x0800, 0, 0, ${dy}, 0);
    `;
    execFile('powershell', ['-NoProfile', '-Command', ps], () => {});
    return;
  }

  if (plat === 'darwin') {
    const swiftCode = `
      import CoreGraphics
      let pt = CGPoint(x: ${rx}, y: ${ry})
      CGEvent(mouseEventSource: nil, mouseType: .mouseMoved, mouseCursorPosition: pt, mouseButton: .left)?.post(tap: .cghidEventTap)
      CGEvent(scrollWheelEvent2Source: nil, units: .pixel, wheelCount: 1, wheel1: ${dy}, wheel2: 0, wheel3: 0)?.post(tap: .cghidEventTap)
    `;
    execFile('swift', ['-e', swiftCode], () => {});
    return;
  }

  const btn = dy > 0 ? '4' : '5';
  execFile('xdotool', ['mousemove', String(rx), String(ry), 'click', '--repeat', '3', btn], () => {});
}

module.exports = { clickAt, scrollAt };
