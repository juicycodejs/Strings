import XCTest
@testable import Strings

final class VaultTests: XCTestCase {
    private let vault = Vault(file: URL.applicationSupportDirectory.appending(path: "PrivateTest/words"), name: "words-test")
    private let letter = "I still have your blue jumper. मुझे नींद नहीं आती 💙"

    override func setUpWithError() throws { try vault.erase() }
    override func tearDownWithError() throws { try vault.erase() }

    func testStartsEmpty() throws {
        XCTAssertNil(try vault.open())
    }

    func testGivesBackTheNewestWords() throws {
        try vault.save("first")
        try vault.save(letter)
        XCTAssertEqual(try vault.open(), letter)
    }

    func testTheFileCannotBeRead() throws {
        try vault.save(letter)
        let once = try Data(contentsOf: vault.file)
        XCTAssertNil(once.range(of: Data("jumper".utf8)))
        try vault.save(letter)
        XCTAssertNotEqual(once, try Data(contentsOf: vault.file), "the same words never look the same twice")
    }

    func testNoticesTampering() throws {
        try vault.save(letter)
        var raw = try Data(contentsOf: vault.file)
        raw[raw.count / 2] ^= 1
        try raw.write(to: vault.file)
        XCTAssertThrowsError(try vault.open())
    }

    func testSaysSoWhenTheKeyIsGone() throws {
        try vault.save(letter)
        let raw = try Data(contentsOf: vault.file)
        try vault.erase()
        try raw.write(to: vault.file)
        XCTAssertThrowsError(try vault.open())
        XCTAssertTrue(FileManager.default.fileExists(atPath: vault.file.path), "and leaves the file for another try")
    }

    func testErasesTheFileAndTheKey() throws {
        try vault.save(letter)
        try vault.erase()
        XCTAssertFalse(FileManager.default.fileExists(atPath: vault.file.path))
        XCTAssertNil(try vault.key())
        XCTAssertNil(try vault.open())
    }

    func testAFreshStartGetsAFreshKey() throws {
        try vault.save(letter)
        let old = try XCTUnwrap(try vault.key())
        try FileManager.default.removeItem(at: vault.file) // As if the app had been deleted and installed again.
        try vault.save(letter)
        XCTAssertNotEqual(old, try vault.key())
    }

    func testIsLeftOutOfBackups() throws {
        try vault.save(letter)
        let folder = vault.file.deletingLastPathComponent()
        XCTAssertEqual(try folder.resourceValues(forKeys: [.isExcludedFromBackupKey]).isExcludedFromBackup, true)
    }

    func testHoldsYearsOfWriting() throws {
        let long = String(repeating: letter, count: 20_000)
        try vault.save(long)
        XCTAssertEqual(try vault.open(), long)
    }
}
