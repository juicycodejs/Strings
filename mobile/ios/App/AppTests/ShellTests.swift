import UIKit
import XCTest
@testable import Strings

final class ShellTests: XCTestCase {
    func testOpensWhatStringsUses() {
        for link in ["tel:14416", "sms:85258?&body=hi", "https://wa.me/919876543210?text=hi", "https://findahelpline.com", "HTTPS://WA.ME/1"] {
            XCTAssertTrue(Links.allowed(URL(string: link)!), link)
        }
    }

    func testOpensNothingElse() {
        for link in ["http://wa.me/1", "https://wa.me.evil.com", "https://evil-wa.me", "https://wa.me@evil.com", "https://example.com",
                     "javascript:alert(1)", "file:///etc/hosts", "facetime:me@example.com", "itms-apps://apps.apple.com"] {
            XCTAssertFalse(Links.allowed(URL(string: link)!), link)
        }
    }

    /// The app switcher must only ever see the cover.
    @MainActor func testCoversTheScreenWhenItIsLeft() throws {
        let scene = try XCTUnwrap(UIApplication.shared.connectedScenes.first as? UIWindowScene)
        let delegate = try XCTUnwrap(scene.delegate as? SceneDelegate)
        let window = try XCTUnwrap(delegate.window)
        delegate.sceneWillResignActive(scene)
        XCTAssertIdentical(window.subviews.last, delegate.cover)
        XCTAssertEqual(delegate.cover?.frame, window.bounds)
        delegate.sceneDidBecomeActive(scene)
        XCTAssertNil(delegate.cover)
    }

    /// Without this, the web view would keep its own unlocked copy of things.
    @MainActor func testTheWebViewKeepsNothing() throws {
        let scene = try XCTUnwrap(UIApplication.shared.connectedScenes.first as? UIWindowScene)
        let main = try XCTUnwrap((scene.delegate as? SceneDelegate)?.window?.rootViewController as? MainViewController)
        XCTAssertFalse(try XCTUnwrap(main.pages.webView).configuration.websiteDataStore.isPersistent)
        XCTAssertTrue(try XCTUnwrap(main.pages.webView).allowsBackForwardNavigationGestures)
    }

    /// One version number for the web app and both phone apps.
    func testCarriesAVersion() {
        let info = Bundle.main.infoDictionary!
        let parts = (info["CFBundleShortVersionString"] as! String).split(separator: ".").map { Int($0)! }
        XCTAssertEqual(info["CFBundleVersion"] as? String, String(parts[0] * 1_000_000 + parts[1] * 1_000 + parts[2]))
    }
}
