// A Mac window around the built web app. The pages are read from the app
// bundle, so it needs no server and no internet connection.
import Cocoa
import UniformTypeIdentifiers
import WebKit

let scheme = "k2boot"

/// Serves Contents/Resources/web as k2boot://app/…
final class BundleFiles: NSObject, WKURLSchemeHandler {
    let root = Bundle.main.resourceURL!.appendingPathComponent("web").standardizedFileURL

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        let url = task.request.url!
        let file = root.appendingPathComponent(url.path).standardizedFileURL
        guard file.path.hasPrefix(root.path + "/"), let data = try? Data(contentsOf: file) else {
            task.didFailWithError(URLError(.fileDoesNotExist))
            return
        }
        let type = UTType(filenameExtension: file.pathExtension)?.preferredMIMEType
        task.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: [
            "Content-Type": type ?? "application/octet-stream",
            "Content-Length": String(data.count),
        ])!)
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}

final class AppDelegate: NSObject, NSApplicationDelegate, WKUIDelegate, WKNavigationDelegate, WKDownloadDelegate {
    var window: NSWindow!
    var web: WKWebView!
    var saved: [ObjectIdentifier: URL] = [:]

    func applicationDidFinishLaunching(_ note: Notification) {
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(BundleFiles(), forURLScheme: scheme)
        web = WKWebView(frame: .zero, configuration: config)
        web.uiDelegate = self
        web.navigationDelegate = self

        window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1240, height: 860),
                          styleMask: [.titled, .closable, .miniaturizable, .resizable],
                          backing: .buffered, defer: false)
        window.title = "K2 Boot Screen Maker"
        window.contentView = web
        window.contentMinSize = NSSize(width: 420, height: 480)
        window.center()
        window.setFrameAutosaveName("main")
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
        web.load(URLRequest(url: URL(string: "\(scheme)://app/index.html")!))
        #if TESTING
        runTest()
        #endif
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ app: NSApplication) -> Bool { true }

    // The "Upload" buttons
    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
        let panel = NSOpenPanel()
        panel.allowsMultipleSelection = parameters.allowsMultipleSelection
        panel.allowedContentTypes = [.image, .audio]
        panel.beginSheetModal(for: window) { completionHandler($0 == .OK ? panel.urls : nil) }
    }

    // The "Download" button: save into Downloads, then show the file in Finder
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if action.shouldPerformDownload { return decisionHandler(.download) }
        decisionHandler(action.request.url?.scheme == scheme ? .allow : .cancel)
    }

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) {
        download.delegate = self
    }

    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse,
                  suggestedFilename: String, completionHandler: @escaping (URL?) -> Void) {
        let folder = FileManager.default.urls(for: .downloadsDirectory, in: .userDomainMask)[0]
        let file = folder.appendingPathComponent(suggestedFilename)
        saved[ObjectIdentifier(download)] = file
        completionHandler(file)
    }

    func downloadDidFinish(_ download: WKDownload) {
        guard let file = saved.removeValue(forKey: ObjectIdentifier(download)) else { return }
        NSWorkspace.shared.activateFileViewerSelecting([file])
    }

    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        saved[ObjectIdentifier(download)] = nil
        let alert = NSAlert()
        alert.messageText = "The boot screen could not be saved"
        alert.informativeText = error.localizedDescription
        alert.beginSheetModal(for: window)
    }

    #if TESTING
    /// Runs the script named by K2_TEST in the page, prints its answer and a snapshot, and quits.
    func runTest() {
        let env = ProcessInfo.processInfo.environment
        let script = try! String(contentsOfFile: env["K2_TEST"]!, encoding: .utf8)
        Task { @MainActor in
            try? await Task.sleep(for: .seconds(2))
            do { print(try await web.callAsyncJavaScript(script, contentWorld: .page) ?? "nil") }
            catch { print("FAILED", error) }
            let image = try? await web.takeSnapshot(configuration: nil)
            try? image?.tiffRepresentation?.write(to: URL(fileURLWithPath: env["K2_SHOT"]!))
            try? await Task.sleep(for: .seconds(2))
            NSApp.terminate(nil)
        }
    }
    #endif
}

/// The usual menus: without an Edit menu, copy and paste have no shortcuts.
func makeMenu() -> NSMenu {
    let bar = NSMenu()
    func menu(_ title: String, _ items: [(String, Selector, String)?]) {
        let sub = NSMenu(title: title)
        for item in items {
            if let (name, action, key) = item { sub.addItem(withTitle: name, action: action, keyEquivalent: key) }
            else { sub.addItem(.separator()) }
        }
        let holder = NSMenuItem()
        holder.submenu = sub
        bar.addItem(holder)
    }
    menu("K2 Boot Screen Maker", [
        ("About K2 Boot Screen Maker", #selector(NSApplication.orderFrontStandardAboutPanel(_:)), ""), nil,
        ("Hide K2 Boot Screen Maker", #selector(NSApplication.hide(_:)), "h"), nil,
        ("Quit K2 Boot Screen Maker", #selector(NSApplication.terminate(_:)), "q"),
    ])
    menu("Edit", [
        ("Undo", Selector(("undo:")), "z"), ("Redo", Selector(("redo:")), "Z"), nil,
        ("Cut", #selector(NSText.cut(_:)), "x"), ("Copy", #selector(NSText.copy(_:)), "c"),
        ("Paste", #selector(NSText.paste(_:)), "v"), ("Select All", #selector(NSText.selectAll(_:)), "a"),
    ])
    menu("Window", [
        ("Minimize", #selector(NSWindow.performMiniaturize(_:)), "m"),
        ("Close", #selector(NSWindow.performClose(_:)), "w"),
    ])
    return bar
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.setActivationPolicy(.regular)
app.mainMenu = makeMenu()
app.run()
