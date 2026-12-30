import CryptoKit
import Foundation
import Security

/// What someone writes, in one file that only this phone can read.
///
/// It's locked with AES-256-GCM. The key lives in the Keychain, is only there
/// while the phone is unlocked, and is never copied to iCloud, a backup or
/// another device. iOS locks the file a second time with the phone's passcode.
struct Vault {
    let file: URL
    let name: String

    enum Problem: Error { case noKey, keychain(OSStatus) }

    static let words = Vault(
        file: URL.applicationSupportDirectory.appending(path: "Private/words"),
        name: "words"
    )

    /// Nil when nothing has been saved. Throws when there is something, but it can't be unlocked.
    func open() throws -> String? {
        guard FileManager.default.fileExists(atPath: file.path) else { return nil }
        let locked = try AES.GCM.SealedBox(combined: Data(contentsOf: file))
        guard let key = try key() else { throw Problem.noKey }
        return String(decoding: try AES.GCM.open(locked, using: key), as: UTF8.self)
    }

    /// All of it or none of it: if the phone dies halfway, the last good copy is still there.
    func save(_ text: String) throws {
        // Deleting an app leaves its keys behind. A fresh start gets a fresh key.
        let started = FileManager.default.fileExists(atPath: file.path)
        let key = try started ? key() ?? newKey() : newKey()
        let locked = try AES.GCM.seal(Data(text.utf8), using: key) // Picks a new random nonce every time.
        try makeFolder()
        try locked.combined!.write(to: file, options: [.atomic, .completeFileProtection])
    }

    /// Without the key, any copy of the file left on the phone is only noise.
    func erase() throws {
        if FileManager.default.fileExists(atPath: file.path) { try FileManager.default.removeItem(at: file) }
        try forgetKey()
    }

    /// Leaves the whole folder out of iCloud and computer backups.
    private func makeFolder() throws {
        var folder = file.deletingLastPathComponent()
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try folder.setResourceValues(values)
    }

    // MARK: - The key

    private var item: [CFString: Any] {
        [kSecClass: kSecClassGenericPassword, kSecAttrService: "io.github.juicycodejs.strings", kSecAttrAccount: name]
    }

    func key() throws -> SymmetricKey? {
        var found: CFTypeRef?
        let status = SecItemCopyMatching(item.merging([kSecReturnData: true]) { $1 } as CFDictionary, &found)
        if status == errSecItemNotFound { return nil }
        guard status == errSecSuccess, let bytes = found as? Data else { throw Problem.keychain(status) }
        return SymmetricKey(data: bytes)
    }

    private func newKey() throws -> SymmetricKey {
        try forgetKey()
        let key = SymmetricKey(size: .bits256)
        let status = SecItemAdd(item.merging([
            kSecValueData: key.withUnsafeBytes { Data($0) },
            kSecAttrAccessible: kSecAttrAccessibleWhenUnlockedThisDeviceOnly,
        ]) { $1 } as CFDictionary, nil)
        guard status == errSecSuccess else { throw Problem.keychain(status) }
        return key
    }

    private func forgetKey() throws {
        let status = SecItemDelete(item as CFDictionary)
        guard status == errSecSuccess || status == errSecItemNotFound else { throw Problem.keychain(status) }
    }
}
