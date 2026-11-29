import Cocoa
import WebKit
import CoreGraphics
import ApplicationServices
import ScreenCaptureKit
import UniformTypeIdentifiers

struct DetectedDot: Codable {
    let x: Double
    let y: Double
    let clickX: Double
    let clickY: Double
    let width: Double
    let height: Double
}

struct VisionScanResult {
    let dots: [DetectedDot]
    let stripSignature: [Double] // 64-bucket vertical luminance fingerprint around list column
}

struct CustomCharacterSpec: Codable {
    let id: String
    let name: String
    let badge: String
    let dataUrl: String
    let attackStyle: String
    let callout: String
}

struct PersistedConfig: Codable {
    var currentCharacter: String
    var voiceMode: String
    var customCharacters: [CustomCharacterSpec]
    var customVoices: [String: [String: String]]
}

final class RedDotVision {
    static func scanMainDisplay(anchorX: Double? = nil, completion: @escaping (VisionScanResult) -> Void) {
        guard let screen = NSScreen.main else {
            completion(VisionScanResult(dots: [], stripSignature: []))
            return
        }
        let screenFrame = screen.frame

        if #available(macOS 14.0, *) {
            Task {
                do {
                    let content = try await SCShareableContent.excludingDesktopWindows(false, onScreenWindowsOnly: true)
                    guard let display = content.displays.first else {
                        completion(VisionScanResult(dots: [], stripSignature: []))
                        return
                    }
                    let filter = SCContentFilter(display: display, excludingWindows: [])
                    let config = SCStreamConfiguration()
                    config.width = Int(screenFrame.width)
                    config.height = Int(screenFrame.height)
                    config.showsCursor = false

                    let cgImage = try await SCScreenshotManager.captureImage(contentFilter: filter, configuration: config)
                    let result = analyzeImage(cgImage, screenFrame: screenFrame, anchorX: anchorX)
                    completion(result)
                } catch {
                    completion(VisionScanResult(dots: [], stripSignature: []))
                }
            }
        } else {
            completion(VisionScanResult(dots: [], stripSignature: []))
        }
    }

    static func signatureDistance(_ a: [Double], _ b: [Double]) -> Double {
        guard !a.isEmpty, a.count == b.count else { return 1.0 }
        var sum = 0.0
        for i in 0..<a.count { sum += abs(a[i] - b[i]) }
        return sum / Double(a.count)
    }

    private static func analyzeImage(_ cgImage: CGImage, screenFrame: CGRect, anchorX: Double?) -> VisionScanResult {
        let imgW = cgImage.width
        let imgH = cgImage.height
        let scaleX = Double(screenFrame.width) / Double(max(1, imgW))
        let scaleY = Double(screenFrame.height) / Double(max(1, imgH))

        let strideStep = max(1, Int(round(1.0 / max(0.25, scaleX))))
        let gridW = imgW / strideStep
        let gridH = imgH / strideStep

        let bytesPerRow = imgW * 4
        var raw = [UInt8](repeating: 0, count: imgH * bytesPerRow)
        guard let ctx = CGContext(
            data: &raw,
            width: imgW,
            height: imgH,
            bitsPerComponent: 8,
            bytesPerRow: bytesPerRow,
            space: CGColorSpaceCreateDeviceRGB(),
            bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
        ) else {
            return VisionScanResult(dots: [], stripSignature: [])
        }
        ctx.draw(cgImage, in: CGRect(x: 0, y: 0, width: imgW, height: imgH))

        var mask = [UInt8](repeating: 0, count: gridW * gridH)
        for gy in 0..<gridH {
            let py = gy * strideStep
            let rowOff = py * bytesPerRow
            for gx in 0..<gridW {
                let px = gx * strideStep
                let idx = rowOff + px * 4
                let r = Double(raw[idx]) / 255.0
                let g = Double(raw[idx + 1]) / 255.0
                let b = Double(raw[idx + 2]) / 255.0
                if isNotificationRed(r: r, g: g, b: b) {
                    mask[gy * gridW + gx] = 1
                }
            }
        }

        var visited = [UInt8](repeating: 0, count: gridW * gridH)
        var results: [DetectedDot] = []
        var queue = [Int]()
        queue.reserveCapacity(512)

        for gy in 0..<gridH {
            for gx in 0..<gridW {
                let start = gy * gridW + gx
                if mask[start] == 0 || visited[start] == 1 { continue }

                visited[start] = 1
                queue.removeAll(keepingCapacity: true)
                queue.append(start)
                var head = 0
                var minX = gx, maxX = gx, minY = gy, maxY = gy
                var count = 0

                while head < queue.count {
                    let cur = queue[head]
                    head += 1
                    count += 1
                    let cx = cur % gridW
                    let cy = cur / gridW
                    if cx < minX { minX = cx }
                    if cx > maxX { maxX = cx }
                    if cy < minY { minY = cy }
                    if cy > maxY { maxY = cy }

                    if count > 1800 { continue }
                    for (nx, ny) in [(cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)] {
                        if nx >= 0 && nx < gridW && ny >= 0 && ny < gridH {
                            let ni = ny * gridW + nx
                            if mask[ni] == 1 && visited[ni] == 0 {
                                visited[ni] = 1
                                queue.append(ni)
                            }
                        }
                    }
                }

                let bw = Double(maxX - minX + 1) * Double(strideStep) * scaleX
                let bh = Double(maxY - minY + 1) * Double(strideStep) * scaleY
                if bw < 7 || bh < 7 || bw > 44 || bh > 30 { continue }
                let aspect = bw / max(1.0, bh)
                if aspect < 0.65 || aspect > 2.6 { continue }
                let fillRatio = (Double(count) * Double(strideStep * strideStep) * scaleX * scaleY) / max(1.0, bw * bh)
                if fillRatio < 0.32 { continue }

                let centerX = (Double(minX + maxX) * 0.5) * Double(strideStep) * scaleX
                let centerY = (Double(minY + maxY) * 0.5) * Double(strideStep) * scaleY
                if centerY < 26 { continue }

                if hasYellowTrafficLightNeighbor(raw: raw, imgW: imgW, imgH: imgH, bytesPerRow: bytesPerRow,
                                                 ptX: centerX, ptY: centerY, scaleX: scaleX, scaleY: scaleY) {
                    continue
                }

                let safeClickX = max(24.0, centerX - 72.0)
                results.append(DetectedDot(x: centerX, y: centerY, clickX: safeClickX, clickY: centerY, width: bw, height: bh))
            }
        }

        results.sort { a, b in
            if abs(a.y - b.y) > 18 { return a.y < b.y }
            return a.x < b.x
        }

        // Compute 64-bucket vertical strip fingerprint around list column to detect scroll top/bottom stops!
        let sampleXPt = anchorX ?? results.first?.clickX ?? (Double(screenFrame.width) * 0.25)
        let stripSig = computeStripSignature(raw: raw, imgW: imgW, imgH: imgH, bytesPerRow: bytesPerRow,
                                             centerPtX: sampleXPt, scaleX: scaleX)
        return VisionScanResult(dots: results, stripSignature: stripSig)
    }

    private static func computeStripSignature(
        raw: [UInt8], imgW: Int, imgH: Int, bytesPerRow: Int, centerPtX: Double, scaleX: Double
    ) -> [Double] {
        let buckets = 64
        var sig = [Double](repeating: 0.0, count: buckets)
        let cx = max(20, min(imgW - 21, Int(centerPtX / max(0.25, scaleX))))
        let yStart = Int(Double(imgH) * 0.14)
        let yEnd = Int(Double(imgH) * 0.90)
        let span = max(1, yEnd - yStart)

        for b in 0..<buckets {
            let py = yStart + (b * span) / buckets
            var lumSum = 0.0
            var samples = 0
            for dx in stride(from: -18, through: 18, by: 6) {
                let px = max(0, min(imgW - 1, cx + dx))
                let idx = py * bytesPerRow + px * 4
                let lum = 0.299 * Double(raw[idx]) + 0.587 * Double(raw[idx + 1]) + 0.114 * Double(raw[idx + 2])
                lumSum += lum / 255.0
                samples += 1
            }
            sig[b] = lumSum / Double(max(1, samples))
        }
        return sig
    }

    private static func isNotificationRed(r: Double, g: Double, b: Double) -> Bool {
        let maxC = max(r, g, b)
        let minC = min(r, g, b)
        let d = maxC - minC
        if maxC < 0.62 || d < 0.34 { return false }
        let s = d / maxC
        if s < 0.52 { return false }
        var h: Double = 0
        if maxC == r { h = ((g - b) / d).truncatingRemainder(dividingBy: 6.0) }
        else if maxC == g { h = (b - r) / d + 2.0 }
        else { h = (r - g) / d + 4.0 }
        h *= 60.0
        if h < 0 { h += 360.0 }
        return h <= 16.0 || h >= 332.0
    }

    private static func hasYellowTrafficLightNeighbor(
        raw: [UInt8], imgW: Int, imgH: Int, bytesPerRow: Int,
        ptX: Double, ptY: Double, scaleX: Double, scaleY: Double
    ) -> Bool {
        for dx in stride(from: 16.0, through: 24.0, by: 2.0) {
            let px = Int((ptX + dx) / scaleX)
            let py = Int(ptY / scaleY)
            if px < 0 || px >= imgW || py < 0 || py >= imgH { continue }
            let idx = py * bytesPerRow + px * 4
            let r = Double(raw[idx]) / 255.0
            let g = Double(raw[idx + 1]) / 255.0
            let b = Double(raw[idx + 2]) / 255.0
            if r > 0.85 && g > 0.62 && g < 0.88 && b < 0.32 { return true }
        }
        return false
    }
}

final class OSInputHelper {
    static func leftClick(at point: CGPoint) {
        let src = CGEventSource(stateID: .hidSystemState)
        if let move = CGEvent(mouseEventSource: src, mouseType: .mouseMoved, mouseCursorPosition: point, mouseButton: .left),
           let down = CGEvent(mouseEventSource: src, mouseType: .leftMouseDown, mouseCursorPosition: point, mouseButton: .left),
           let up = CGEvent(mouseEventSource: src, mouseType: .leftMouseUp, mouseCursorPosition: point, mouseButton: .left) {
            move.post(tap: .cghidEventTap)
            usleep(12_000)
            down.post(tap: .cghidEventTap)
            usleep(18_000)
            up.post(tap: .cghidEventTap)
        }
    }

    static func scroll(at point: CGPoint, deltaY: Int32) {
        let src = CGEventSource(stateID: .hidSystemState)
        if let move = CGEvent(mouseEventSource: src, mouseType: .mouseMoved, mouseCursorPosition: point, mouseButton: .left) {
            move.post(tap: .cghidEventTap)
            usleep(15_000)
        }
        // Smooth multi-tick wheel gesture for reliable scrolling across Electron/AppKit apps (Bilibili, WeChat, QQ)
        let steps: Int32 = 4
        let stepDelta = deltaY / steps
        for _ in 0..<steps {
            if let wheel = CGEvent(scrollWheelEvent2Source: src, units: .pixel, wheelCount: 1, wheel1: stepDelta, wheel2: 0, wheel3: 0) {
                wheel.post(tap: .cghidEventTap)
            }
            usleep(28_000)
        }
    }
}

final class AppDelegate: NSObject, NSApplicationDelegate, WKScriptMessageHandler, WKNavigationDelegate {
    private var statusItem: NSStatusItem!
    private var panel: NSPanel!
    private var webView: WKWebView!
    private var globalKeyMonitor: Any?

    private var config = PersistedConfig(
        currentCharacter: "hakimi",
        voiceMode: "kichiku",
        customCharacters: [],
        customVoices: [:]
    )

    private var dryRunMode = false
    private var isHunting = false
    private var huntCancelled = false
    private var batchCompletion: ((Int) -> Void)?

    private let builtinRoster: [(id: String, title: String)] = [
        ("hakimi", "🐱 哈基米 · 圆头耄耋"),
        ("usagi", "🐰 乌萨奇 · 兔哥"),
        ("doro", "🎀 Doro · 粉色暴走兽"),
        ("capybara", "🍊 卡皮巴拉 · 佛系水豚"),
        ("nailoong", "🦖 奶龙 · 抽象显眼包")
    ]

    private var appSupportDir: URL {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first!
        let dir = base.appendingPathComponent("RedDotHunter", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir
    }

    private var configFileUrl: URL {
        appSupportDir.appendingPathComponent("config.json")
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.setActivationPolicy(.accessory)
        loadConfig()
        setupOverlayWindow()
        setupStatusBar()
        setupGlobalEscapeMonitor()
    }

    private func loadConfig() {
        guard let data = try? Data(contentsOf: configFileUrl),
              let decoded = try? JSONDecoder().decode(PersistedConfig.self, from: data) else { return }
        config = decoded
    }

    private func saveConfig() {
        if let data = try? JSONEncoder().encode(config) {
            try? data.write(to: configFileUrl)
        }
    }

    private func syncConfigToWebView() {
        guard let data = try? JSONEncoder().encode(config),
              let json = String(data: data, encoding: .utf8) else { return }
        webView.evaluateJavaScript("window.RDHDesktop && window.RDHDesktop.syncConfig(\(json));", completionHandler: nil)
    }

    private func setupOverlayWindow() {
        guard let screen = NSScreen.main else { return }
        panel = NSPanel(
            contentRect: screen.frame,
            styleMask: [.borderless, .nonactivatingPanel],
            backing: .buffered,
            defer: false
        )
        panel.isOpaque = false
        panel.backgroundColor = .clear
        panel.hasShadow = false
        panel.ignoresMouseEvents = true
        panel.level = .screenSaver
        panel.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .ignoresCycle]

        let wkConfig = WKWebViewConfiguration()
        wkConfig.userContentController.add(self, name: "nativeBridge")
        wkConfig.mediaTypesRequiringUserActionForPlayback = []

        webView = WKWebView(frame: screen.frame, configuration: wkConfig)
        webView.navigationDelegate = self
        webView.setValue(false, forKey: "drawsBackground")
        webView.autoresizingMask = [.width, .height]
        panel.contentView = webView

        if let htmlUrl = Bundle.main.url(forResource: "overlay", withExtension: "html") {
            webView.loadFileURL(htmlUrl, allowingReadAccessTo: htmlUrl.deletingLastPathComponent())
        } else {
            let fallbackUrl = URL(fileURLWithPath: FileManager.default.currentDirectoryPath).appendingPathComponent("overlay.html")
            webView.loadFileURL(fallbackUrl, allowingReadAccessTo: fallbackUrl.deletingLastPathComponent())
        }
        panel.orderFrontRegardless()
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        syncConfigToWebView()
    }

    private func setupStatusBar() {
        statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
        statusItem.button?.title = "🐱 清红点"
        rebuildMenu()
    }

    private func rebuildMenu() {
        let menu = NSMenu()

        let huntItem = NSMenuItem(title: "一键多轮上下滚轮追击直到清零（真实点击）", action: #selector(startMultiRoundScreenHunt), keyEquivalent: "k")
        huntItem.keyEquivalentModifierMask = [.command, .shift]
        huntItem.target = self
        menu.addItem(huntItem)

        let demoItem = NSMenuItem(title: "无接触演练模式（只播动画与配音，不点鼠标）", action: #selector(startDryRunDemo), keyEquivalent: "d")
        demoItem.keyEquivalentModifierMask = [.command, .shift]
        demoItem.target = self
        menu.addItem(demoItem)

        menu.addItem(.separator())

        let charHeader = NSMenuItem(title: "出战角色", action: nil, keyEquivalent: "")
        charHeader.isEnabled = false
        menu.addItem(charHeader)

        for entry in builtinRoster {
            let item = NSMenuItem(title: entry.title, action: #selector(selectCharacter(_:)), keyEquivalent: "")
            item.representedObject = entry.id
            item.state = (entry.id == config.currentCharacter) ? .on : .off
            item.target = self
            menu.addItem(item)
        }

        for custom in config.customCharacters {
            let item = NSMenuItem(title: "🖼️ \(custom.name)（自定义）", action: #selector(selectCharacter(_:)), keyEquivalent: "")
            item.representedObject = custom.id
            item.state = (custom.id == config.currentCharacter) ? .on : .off
            item.target = self
            menu.addItem(item)
        }

        let uploadCharItem = NSMenuItem(title: "➕ 上传自定义角色图片 / GIF...", action: #selector(uploadCustomCharacter), keyEquivalent: "")
        uploadCharItem.target = self
        menu.addItem(uploadCharItem)

        menu.addItem(.separator())

        let voiceHeader = NSMenuItem(title: "鬼畜配音包 & 音效", action: nil, keyEquivalent: "")
        voiceHeader.isEnabled = false
        menu.addItem(voiceHeader)

        for (mode, label) in [
            ("kichiku", "🔊 角色短促打击音效"),
            ("chaos_meme", "🎲 全网短梗随机连爆 (30 条)"),
            ("sfx", "✨ 仅极简合成音效"),
            ("mute", "🔇 静音")
        ] {
            let mItem = NSMenuItem(title: label, action: #selector(selectVoiceMode(_:)), keyEquivalent: "")
            mItem.representedObject = mode
            mItem.state = (config.voiceMode == mode) ? .on : .off
            mItem.target = self
            menu.addItem(mItem)
        }

        let uploadVoiceItem = NSMenuItem(title: "🎙️ 为当前角色导入自定义音频 (.mp3/.wav)...", action: #selector(uploadCustomVoice), keyEquivalent: "")
        uploadVoiceItem.target = self
        menu.addItem(uploadVoiceItem)

        menu.addItem(.separator())

        let stopItem = NSMenuItem(title: "紧急停止当前清点 (ESC)", action: #selector(abortHunt), keyEquivalent: "")
        stopItem.target = self
        menu.addItem(stopItem)

        let quitItem = NSMenuItem(title: "退出 红点终结者", action: #selector(quitApp), keyEquivalent: "q")
        quitItem.target = self
        menu.addItem(quitItem)

        statusItem.menu = menu
    }

    private func setupGlobalEscapeMonitor() {
        globalKeyMonitor = NSEvent.addGlobalMonitorForEvents(matching: .keyDown) { [weak self] event in
            if event.keyCode == 53 { // ESC
                self?.abortHunt()
                return
            }
            // Global Cmd+Shift+K hotkey from ANY app (WeChat, Bilibili Desktop, DingTalk, Feishu...)
            let mods = event.modifierFlags.intersection([.command, .shift, .option, .control])
            if event.keyCode == 40 && mods == [.command, .shift] {
                DispatchQueue.main.async {
                    self?.startMultiRoundScreenHunt()
                }
            }
        }
    }

    private func ensureDesktopPermissions() -> Bool {
        let hasScreen = CGPreflightScreenCaptureAccess()
        let hasAx = AXIsProcessTrusted()
        if hasScreen && hasAx { return true }

        if !hasScreen {
            _ = CGRequestScreenCaptureAccess()
        }
        if !hasAx {
            let opts = [kAXTrustedCheckOptionPrompt.takeUnretainedValue() as String: true] as CFDictionary
            _ = AXIsProcessTrustedWithOptions(opts)
        }

        NSApp.activate(ignoringOtherApps: true)
        let alert = NSAlert()
        alert.messageText = "需要开启 macOS 桌面权限才能自动识别并点击红点"
        alert.informativeText = """
        请在「系统设置 → 隐私与安全性」中勾选 RedDotHunter：
        • 屏幕录制：\(hasScreen ? "已开启 ✓" : "未开启（用于识别微信/B站/钉钉上的小红点）")
        • 辅助功能：\(hasAx ? "已开启 ✓" : "未开启（用于自动点击已读与滚轮追击）")

        勾选后重新点一次即可真实清屏！你也可以先点菜单里的「无接触演练模式」立刻体验破屏动画和音效。
        """
        alert.addButton(withTitle: "打开系统设置")
        alert.addButton(withTitle: "先跑无接触演练模式")
        alert.addButton(withTitle: "稍后")
        let resp = alert.runModal()
        if resp == .alertFirstButtonReturn {
            let urlStr = !hasScreen
                ? "x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture"
                : "x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility"
            if let u = URL(string: urlStr) { NSWorkspace.shared.open(u) }
        } else if resp == .alertSecondButtonReturn {
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.15) { [weak self] in
                self?.startDryRunDemo()
            }
        }
        return false
    }

    @objc private func selectCharacter(_ sender: NSMenuItem) {
        if let id = sender.representedObject as? String {
            config.currentCharacter = id
            saveConfig()
            syncConfigToWebView()
            rebuildMenu()
        }
    }

    @objc private func selectVoiceMode(_ sender: NSMenuItem) {
        if let mode = sender.representedObject as? String {
            config.voiceMode = mode
            saveConfig()
            syncConfigToWebView()
            rebuildMenu()
        }
    }

    @objc private func uploadCustomCharacter() {
        NSApp.activate(ignoringOtherApps: true)
        let dialog = NSOpenPanel()
        dialog.title = "选择自定义角色图片或动图 GIF"
        dialog.canChooseFiles = true
        dialog.canChooseDirectories = false
        dialog.allowedContentTypes = [.png, .jpeg, .gif, .webP]

        if dialog.runModal() == .OK, let url = dialog.url, let data = try? Data(contentsOf: url) {
            let ext = url.pathExtension.lowercased()
            let mime = ext == "gif" ? "image/gif" : ext == "jpg" || ext == "jpeg" ? "image/jpeg" : ext == "webp" ? "image/webp" : "image/png"
            let dataUrl = "data:\(mime);base64,\(data.base64EncodedString())"
            let name = String(url.deletingPathExtension().lastPathComponent.prefix(10))
            let spec = CustomCharacterSpec(
                id: "custom_\(Int(Date().timeIntervalSince1970))",
                name: name.isEmpty ? "自定义角色" : name,
                badge: "自定义",
                dataUrl: dataUrl,
                attackStyle: "hiss",
                callout: "红点受死!"
            )
            config.customCharacters.append(spec)
            config.currentCharacter = spec.id
            saveConfig()
            syncConfigToWebView()
            rebuildMenu()
        }
    }

    @objc private func uploadCustomVoice() {
        NSApp.activate(ignoringOtherApps: true)
        let dialog = NSOpenPanel()
        dialog.title = "导入自定义鬼畜攻击配音 (.mp3 / .wav / .m4a)"
        dialog.canChooseFiles = true
        dialog.canChooseDirectories = false
        dialog.allowedContentTypes = [.mp3, .wav, .mpeg4Audio, .audio]

        if dialog.runModal() == .OK, let url = dialog.url, let data = try? Data(contentsOf: url) {
            let ext = url.pathExtension.lowercased()
            let mime = ext == "wav" ? "audio/wav" : ext == "m4a" ? "audio/mp4" : "audio/mpeg"
            let dataUrl = "data:\(mime);base64,\(data.base64EncodedString())"
            var map = config.customVoices[config.currentCharacter] ?? [:]
            map["attack"] = dataUrl
            config.customVoices[config.currentCharacter] = map
            config.voiceMode = "kichiku"
            saveConfig()
            syncConfigToWebView()
            rebuildMenu()
            webView.evaluateJavaScript("window.RDHDesktop && window.RDHDesktop.previewVoice('\(config.currentCharacter)', 'attack');", completionHandler: nil)
        }
    }

    @objc private func startDryRunDemo() {
        if isHunting { return }
        dryRunMode = true
        isHunting = true
        huntCancelled = false
        let w = Double(NSScreen.main?.frame.width ?? 1440)
        let sampleDots = (0..<6).map { i in
            DetectedDot(x: w * 0.28, y: 200.0 + Double(i) * 72.0, clickX: w * 0.22, clickY: 200.0 + Double(i) * 72.0, width: 20, height: 20)
        }
        runWebBatch(dots: sampleDots, startCombo: 0, phaseLabel: "无接触动画演示", speech: "", finish: true) { [weak self] _ in
            self?.isHunting = false
        }
    }

    /// True Multi-Round Bi-Directional Scroll Hunt Until Zero!
    /// Phase 0: Clear visible dots -> Phase 1: Scroll UP until top/empty -> Phase 2: Scroll DOWN until bottom/zero!
    @objc private func startMultiRoundScreenHunt() {
        if isHunting { return }
        if !ensureDesktopPermissions() { return }
        dryRunMode = false
        isHunting = true
        huntCancelled = false

        Task { @MainActor in
            var totalCleared = 0
            var anchorX = Double(NSScreen.main?.frame.width ?? 1440) * 0.22
            var anchorY = Double(NSScreen.main?.frame.height ?? 900) * 0.48
            var attemptedAtCurrentView = Set<String>()

            // Wave 0: Scan & clear current visible screen
            let firstScan = await self.scanAsync(anchorX: nil)
            if self.huntCancelled { self.isHunting = false; return }

            if !firstScan.dots.isEmpty {
                let sortedX = firstScan.dots.map { $0.clickX }.sorted()
                anchorX = sortedX[sortedX.count / 2]
                let sortedY = firstScan.dots.map { $0.clickY }.sorted()
                anchorY = max(160, min(Double(NSScreen.main?.frame.height ?? 900) - 160, sortedY[sortedY.count / 2]))

                totalCleared = await self.runWebBatchAsync(
                    dots: firstScan.dots,
                    startCombo: totalCleared,
                    phaseLabel: "当前屏清点",
                    speech: "",
                    finish: false
                )
                for d in firstScan.dots { attemptedAtCurrentView.insert(self.dotBucket(d)) }
                try? await Task.sleep(nanoseconds: 380_000_000)
            }

            // Phase 1: Scroll UP to catch any unread dots hidden above!
            var lastSig = firstScan.stripSignature
            var emptyUpStreak = 0
            for upRound in 1...8 {
                if self.huntCancelled { break }
                self.announcePhase("向上滚轮追击未读 · 第 \(upRound) 轮", subtext: "已清 \(totalCleared) 个", speech: upRound == 1 ? "上面还有未读？冲！" : "")
                OSInputHelper.scroll(at: CGPoint(x: anchorX, y: anchorY), deltaY: 360)
                try? await Task.sleep(nanoseconds: 420_000_000)
                if self.huntCancelled { break }

                let scan = await self.scanAsync(anchorX: anchorX)
                let moved = RedDotVision.signatureDistance(lastSig, scan.stripSignature) > 0.018
                if moved { attemptedAtCurrentView.removeAll() }
                lastSig = scan.stripSignature

                let freshDots = scan.dots.filter { !attemptedAtCurrentView.contains(self.dotBucket($0)) }
                if !freshDots.isEmpty {
                    emptyUpStreak = 0
                    totalCleared = await self.runWebBatchAsync(
                        dots: freshDots,
                        startCombo: totalCleared,
                        phaseLabel: "向上追击第 \(upRound) 轮",
                        speech: "",
                        finish: false
                    )
                    for d in freshDots { attemptedAtCurrentView.insert(self.dotBucket(d)) }
                    try? await Task.sleep(nanoseconds: 340_000_000)
                } else {
                    emptyUpStreak += 1
                    if !moved || emptyUpStreak >= 2 { break } // Reached top cleanly!
                }
            }

            // Phase 2: Scroll DOWN step-by-step until bottom reached & 0 new red dots remain!
            var emptyDownStreak = 0
            for downRound in 1...18 {
                if self.huntCancelled { break }
                self.announcePhase("向下滚轮扫荡 · 第 \(downRound) 轮", subtext: "已清 \(totalCleared) 个", speech: downRound == 1 ? "往下继续扫荡红点！" : "")
                OSInputHelper.scroll(at: CGPoint(x: anchorX, y: anchorY), deltaY: -380)
                try? await Task.sleep(nanoseconds: 420_000_000)
                if self.huntCancelled { break }

                let scan = await self.scanAsync(anchorX: anchorX)
                let moved = RedDotVision.signatureDistance(lastSig, scan.stripSignature) > 0.018
                if moved { attemptedAtCurrentView.removeAll() }
                lastSig = scan.stripSignature

                let freshDots = scan.dots.filter { !attemptedAtCurrentView.contains(self.dotBucket($0)) }
                if !freshDots.isEmpty {
                    emptyDownStreak = 0
                    totalCleared = await self.runWebBatchAsync(
                        dots: freshDots,
                        startCombo: totalCleared,
                        phaseLabel: "向下扫荡第 \(downRound) 轮",
                        speech: "",
                        finish: false
                    )
                    for d in freshDots { attemptedAtCurrentView.insert(self.dotBucket(d)) }
                    try? await Task.sleep(nanoseconds: 340_000_000)
                } else {
                    emptyDownStreak += 1
                    if !moved && emptyDownStreak >= 2 { break } // Reached bottom with 0 remaining!
                }
            }

            if !self.huntCancelled {
                await self.finishHuntUI(totalCleared: totalCleared)
            }
            self.isHunting = false
        }
    }

    private func dotBucket(_ d: DetectedDot) -> String {
        "\(Int(round(d.x / 16.0)))_\(Int(round(d.y / 16.0)))"
    }

    private func scanAsync(anchorX: Double?) async -> VisionScanResult {
        await withCheckedContinuation { cont in
            RedDotVision.scanMainDisplay(anchorX: anchorX) { res in
                cont.resume(returning: res)
            }
        }
    }

    private func runWebBatchAsync(dots: [DetectedDot], startCombo: Int, phaseLabel: String, speech: String, finish: Bool) async -> Int {
        await withCheckedContinuation { cont in
            runWebBatch(dots: dots, startCombo: startCombo, phaseLabel: phaseLabel, speech: speech, finish: finish) { finalCombo in
                cont.resume(returning: finalCombo)
            }
        }
    }

    private func runWebBatch(dots: [DetectedDot], startCombo: Int, phaseLabel: String, speech: String, finish: Bool, completion: @escaping (Int) -> Void) {
        guard let data = try? JSONEncoder().encode(dots),
              let json = String(data: data, encoding: .utf8) else {
            completion(startCombo)
            return
        }
        batchCompletion = completion
        let escPhase = phaseLabel.replacingOccurrences(of: "'", with: "\\'")
        let escSpeech = speech.replacingOccurrences(of: "'", with: "\\'")
        let js = "window.RDHDesktop && window.RDHDesktop.huntBatch(\(json), '\(config.currentCharacter)', \(startCombo), '\(escPhase)', '\(escSpeech)', \(finish ? "true" : "false"));"
        webView.evaluateJavaScript(js, completionHandler: nil)
    }

    private func announcePhase(_ title: String, subtext: String, speech: String) {
        let t = title.replacingOccurrences(of: "'", with: "\\'")
        let s = subtext.replacingOccurrences(of: "'", with: "\\'")
        let sp = speech.replacingOccurrences(of: "'", with: "\\'")
        webView.evaluateJavaScript("window.RDHDesktop && window.RDHDesktop.announcePhase('\(t)', '\(s)', '\(sp)');", completionHandler: nil)
    }

    private func finishHuntUI(totalCleared: Int) async {
        await withCheckedContinuation { (cont: CheckedContinuation<Void, Never>) in
            batchCompletion = { _ in cont.resume() }
            webView.evaluateJavaScript("window.RDHDesktop && window.RDHDesktop.finishHunt(\(totalCleared));", completionHandler: nil)
        }
    }

    @objc private func abortHunt() {
        huntCancelled = true
        isHunting = false
        if let cb = batchCompletion {
            batchCompletion = nil
            cb(0)
        }
        webView.evaluateJavaScript("window.RDHDesktop && window.RDHDesktop.abort();", completionHandler: nil)
    }

    @objc private func quitApp() {
        NSApp.terminate(nil)
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let dict = message.body as? [String: Any],
              let action = dict["action"] as? String else { return }

        if action == "click", !dryRunMode,
           let cx = dict["clickX"] as? Double,
           let cy = dict["clickY"] as? Double {
            OSInputHelper.leftClick(at: CGPoint(x: cx, y: cy))
        } else if action == "batchDone" {
            let combo = dict["combo"] as? Int ?? 0
            let cb = batchCompletion
            batchCompletion = nil
            cb?(combo)
        }
    }
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.run()
