import Capacitor
import UIKit
import UniformTypeIdentifiers
import WebKit

/// The iPhone's half of what's described in mobile/src/shell.ts.
@objc(ShellPlugin)
final class ShellPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "ShellPlugin"
    let jsName = "Shell"
    let pluginMethods: [CAPPluginMethod] = ["open", "save", "erase", "screen", "sky", "textSize", "copy", "hand"].map {
        CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise)
    }
    private var handing: Handing?

    /// Nil lets our own pages load. Anything else either opens in another app or goes nowhere.
    override func shouldOverrideLoad(_ navigationAction: WKNavigationAction) -> NSNumber? {
        guard let url = navigationAction.request.url, url.scheme != bridge?.config.localURL.scheme else { return nil }
        if Links.allowed(url) { UIApplication.shared.open(url) }
        return true
    }

    @objc func open(_ call: CAPPluginCall) {
        answer(call) { ["text": try Vault.words.open() ?? NSNull()] }
    }

    @objc func save(_ call: CAPPluginCall) {
        answer(call) { try Vault.words.save(call.getString("text") ?? ""); return [:] }
    }

    @objc func erase(_ call: CAPPluginCall) {
        answer(call) { try Vault.words.erase(); return [:] }
    }

    /// Android needs telling which screens are private. Here, SceneDelegate covers all of them.
    @objc func screen(_ call: CAPPluginCall) { call.resolve() }

    /// Shows behind the rounded corners of the keyboard.
    @objc func sky(_ call: CAPPluginCall) {
        let low = call.getInt("low") ?? 0
        let part = { (shift: Int) in CGFloat((low >> shift) & 255) / 255 }
        DispatchQueue.main.async {
            self.bridge?.viewController?.parent?.view.backgroundColor = UIColor(red: part(16), green: part(8), blue: part(0), alpha: 1)
            call.resolve()
        }
    }

    @objc func textSize(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            call.resolve(["scale": Double(UIFontMetrics(forTextStyle: .body).scaledValue(for: 100) / 100)])
        }
    }

    /// Stays on this phone instead of spreading to their other Apple devices, and is gone in ten minutes.
    @objc func copy(_ call: CAPPluginCall) {
        let text = call.getString("text") ?? ""
        DispatchQueue.main.async {
            UIPasteboard.general.setItems(
                [[UTType.utf8PlainText.identifier: text]],
                options: [.localOnly: true, .expirationDate: Date(timeIntervalSinceNow: 600)]
            )
            call.resolve()
        }
    }

    /// They choose where it goes. The unlocked copy it takes to do that is deleted straight afterwards.
    @objc func hand(_ call: CAPPluginCall) {
        let folder = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
        let file = folder.appending(path: (call.getString("name") ?? "strings-backup.json").replacingOccurrences(of: "/", with: "-"))
        do {
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            try Data((call.getString("text") ?? "").utf8).write(to: file, options: .completeFileProtection)
        } catch {
            call.reject("nowhere to save")
            return
        }
        DispatchQueue.main.async {
            let handing = Handing { [weak self] saved in
                try? FileManager.default.removeItem(at: folder)
                self?.handing = nil
                call.resolve(["saved": saved])
            }
            let picker = UIDocumentPickerViewController(forExporting: [file], asCopy: true)
            picker.delegate = handing
            self.handing = handing
            self.bridge?.viewController?.present(picker, animated: true)
        }
    }

    /// Says that something failed, and never what was being saved at the time.
    private func answer(_ call: CAPPluginCall, _ work: () throws -> [String: Any]) {
        do { call.resolve(try work()) } catch { call.reject("\(type(of: error))") }
    }
}

private final class Handing: NSObject, UIDocumentPickerDelegate {
    private let done: (Bool) -> Void
    init(done: @escaping (Bool) -> Void) { self.done = done }
    func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) { done(true) }
    func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) { done(false) }
}
