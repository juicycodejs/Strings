import Capacitor
import WebKit

/// Shows the same pages as the web app, carried inside this one.
final class StringsViewController: CAPBridgeViewController {
    override func webViewConfiguration(for instanceConfiguration: InstanceConfiguration) -> WKWebViewConfiguration {
        let configuration = super.webViewConfiguration(for: instanceConfiguration)
        // What people write goes to the vault, so the web view gets nowhere of its own to keep things.
        configuration.websiteDataStore = .nonPersistent()
        return configuration
    }

    override func capacitorDidLoad() {
        // Every screen in Strings is a step in the web view's history, so a
        // swipe from the edge and the page's own Back do the same thing.
        webView?.allowsBackForwardNavigationGestures = true
        bridge?.registerPluginInstance(ShellPlugin())
    }
}
