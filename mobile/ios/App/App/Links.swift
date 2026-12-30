import Foundation

/// Everything Strings ever opens outside itself: a call, a text, WhatsApp, and a list of helplines.
enum Links {
    private static let sites: Set<String> = ["wa.me", "findahelpline.com"]

    static func allowed(_ url: URL) -> Bool {
        switch url.scheme?.lowercased() {
        case "tel", "sms": return true
        case "https": return sites.contains(url.host?.lowercased() ?? "")
        default: return false
        }
    }
}
