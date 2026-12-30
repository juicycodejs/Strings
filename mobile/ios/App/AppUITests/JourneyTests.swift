import XCTest

/// Uses the app the way a person would, on a simulated iPhone.
final class JourneyTests: XCTestCase {
    private let app = XCUIApplication()

    override func setUp() { continueAfterFailure = false }

    /// Finds something on the page by the words on it, whatever kind of thing it is.
    private func find(_ words: String, _ wait: TimeInterval = 15) -> XCUIElement {
        let match = app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH %@", words)).firstMatch
        XCTAssertTrue(match.waitForExistence(timeout: wait), "can't find: \(words)")
        return match
    }

    private func picture(_ name: String) {
        let shot = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        shot.name = name
        shot.lifetime = .keepAlways
        add(shot)
    }

    func testWordsAreStillThereAfterClosingTheApp() {
        app.launch()
        _ = find("It feels like one big knot", 60)
        picture("1-landing")

        find("Skip to the survey").tap()
        find("I’m 18 or older").tap()
        picture("2-survey")
        find("I need it now").tap()
        find("Open Strings").tap()
        _ = find("What do you need right now?")
        picture("3-main")

        find("Write").tap()
        let page = app.webViews.textViews.firstMatch
        XCTAssertTrue(page.waitForExistence(timeout: 10))
        page.tap()
        page.typeText("The kettle still makes me think of you.")
        // Get help has to stay where it is while someone types, clear of the clock and the keyboard.
        let help = find("Get help")
        XCTAssertTrue(help.isHittable, "the keyboard pushed Get help away")
        XCTAssertGreaterThan(help.frame.minY, 40, "the header slid under the clock")
        XCTAssertGreaterThan(app.keyboards.firstMatch.frame.minY, page.frame.minY + 60, "the keyboard covers what they're writing")
        picture("4-writing")
        app.webViews.staticTexts["Get it out of your head."].tap() // Puts the keyboard away.
        find("Keep it").tap()
        _ = find("Kept, just for you.")

        app.terminate()
        app.launch()
        find("Open Strings", 60).tap()
        _ = find("What do you need right now?")
        find("Write").tap()
        find("Letter to them").tap()
        _ = find("The kettle still makes me think of you.")
        picture("5-still-there")
    }

    func testHelpIsAlwaysThere() {
        app.launch()
        find("Get help", 60).tap()
        _ = find("Talk to a real person.")
        picture("6-help")
        app.webViews.firstMatch.swipeRight(velocity: .slow)
        find("Back").tap()
        _ = find("It feels like one big knot")
    }
}
