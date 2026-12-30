package io.github.juicycodejs.strings

import android.os.ParcelFileDescriptor
import android.os.SystemClock
import android.view.MotionEvent
import android.view.WindowInsets
import android.view.WindowManager.LayoutParams.FLAG_SECURE
import android.view.inputmethod.EditorInfo
import androidx.lifecycle.Lifecycle
import androidx.test.core.app.ActivityScenario
import androidx.test.espresso.Espresso.pressBackUnconditionally
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import java.io.File
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith

/** Uses the whole app the way a person would, on a phone. */
@RunWith(AndroidJUnit4::class)
class AppTest {
    private val words = File(InstrumentationRegistry.getInstrumentation().targetContext.noBackupFilesDir, "words")
    private lateinit var app: ActivityScenario<MainActivity>

    @Before
    fun start() {
        Vault(words).erase()
        app = ActivityScenario.launch(MainActivity::class.java)
        waitFor("It feels like one big knot")
    }

    @After
    fun stop() {
        app.close()
        Vault(words).erase()
    }

    /** Runs a line of JavaScript on the page and gives back the answer. */
    private fun page(js: String): String {
        var answer = ""
        val done = CountDownLatch(1)
        app.onActivity { it.getBridge().webView.evaluateJavascript(js) { found -> answer = found; done.countDown() } }
        assertTrue("the page didn't answer", done.await(10, TimeUnit.SECONDS))
        return answer
    }

    private fun waitUntil(what: String, seconds: Int = 20, ready: () -> Boolean) {
        repeat(seconds * 5) { if (ready()) return; Thread.sleep(200) }
        fail("$what. The page says: ${page("document.body.innerText.slice(0, 300)")}")
    }

    private fun waitFor(text: String) = waitUntil("never saw \"$text\"") { page("document.body.innerText.includes(${quoted(text)})") == "true" }

    private fun tap(text: String) = waitUntil("nothing to tap called \"$text\"") {
        page("(() => { const x = [...document.querySelectorAll('a, button, label, summary')].find((e) => e.textContent.trim().startsWith(${quoted(text)}) && !e.disabled); x?.click(); return !!x; })()") == "true"
    }

    private fun quoted(text: String) = org.json.JSONObject.quote(text)

    private fun hidden(): Boolean {
        var flag = false
        app.onActivity { flag = it.window.attributes.flags and FLAG_SECURE != 0 }
        return flag
    }

    private fun setUp() {
        tap("Skip to the survey")
        tap("I’m 18 or older")
        tap("I need it now")
        tap("Open Strings")
        waitFor("What do you need right now?")
    }

    private fun write(text: String) {
        page("location.hash = 'write'")
        waitFor("Get it out of your head.")
        page("(() => { const t = document.getElementById('page'); Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(t, ${quoted(text)}); t.dispatchEvent(new Event('input', { bubbles: true })); })()")
        tap("Keep it")
        waitFor("Kept, just for you.")
    }

    @Test
    fun wordsAreStillThereAfterClosingTheApp() {
        setUp()
        write("The kettle still makes me think of you.")
        waitUntil("the words were never saved") { words.exists() }
        assertFalse("the file must be locked", String(words.readBytes(), Charsets.UTF_8).contains("kettle"))

        app.close()
        app = ActivityScenario.launch(MainActivity::class.java)
        waitFor("It feels like one big knot")
        tap("Open Strings")
        waitFor("What do you need right now?")
        page("location.hash = 'write'")
        tap("Letter to them")
        waitFor("The kettle still makes me think of you.")
    }

    @Test
    fun privateScreensAreHidden() {
        waitUntil("the landing page stayed hidden") { !hidden() }
        setUp()
        for (screen in listOf("home", "write", "talk", "journey", "people", "plan", "yours", "backup", "night")) {
            page("location.hash = '$screen'")
            waitUntil("$screen can be seen in the app switcher") { hidden() }
        }
        page("location.hash = 'help'")
        waitUntil("someone may want a picture of a helpline") { !hidden() }
    }

    @Test
    fun backGoesBackAndThenLeaves() {
        setUp()
        page("location.hash = 'calm'")
        waitFor("Breathe with the string")
        pressBackUnconditionally()
        waitFor("What do you need right now?")
        repeat(20) { if (app.state == Lifecycle.State.RESUMED) { pressBackUnconditionally(); Thread.sleep(400) } }
        assertEquals("the app steps aside, still open", Lifecycle.State.CREATED, app.state)
    }

    @Test
    fun theWebViewKeepsNothing() {
        assertEquals("null", page("(() => { try { return window.localStorage; } catch { return null; } })()"))
        assertEquals("\"\"", page("document.cookie"))
        app.onActivity {
            val settings = it.getBridge().webView.settings
            assertFalse(settings.allowFileAccess)
            assertFalse(settings.allowContentAccess)
            assertFalse(settings.domStorageEnabled)
        }
    }

    @Test
    fun theKeyboardIsAskedNotToLearn() {
        setUp()
        page("location.hash = 'write'")
        waitFor("Get it out of your head.")
        page("document.getElementById('page').focus()")
        Thread.sleep(500)
        app.onActivity {
            val info = EditorInfo()
            it.getBridge().webView.onCreateInputConnection(info)
            assertTrue(info.imeOptions and EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING != 0)
        }
    }

    /** Whatever else changes, a tap on Get help has to reach it. Under the clock, it wouldn't. */
    @Test
    fun nothingHidesBehindTheClock() {
        setUp()
        for (screen in listOf("home", "help", "about", "yours", "night")) { // Every sky the window gets painted with.
            page("location.hash = '$screen'")
            Thread.sleep(800)
            val top = page("document.querySelector('header a[href=\"#help\"]').getBoundingClientRect().top").toFloat()
            app.onActivity {
                val web = it.getBridge().webView
                val y = IntArray(2).also(web::getLocationOnScreen)[1] + top * it.resources.displayMetrics.density
                val clock = it.window.decorView.rootWindowInsets.getInsets(WindowInsets.Type.statusBars()).top
                assertTrue("$screen: Get help starts at $y, and the clock ends at $clock", clock > 0 && y >= clock - 1)
            }
        }
    }

    /** Get help has to stay on the screen while someone types, and the tabs shouldn't take the room that's left. */
    @Test
    fun thePageMakesRoomForTheKeyboard() {
        val device = InstrumentationRegistry.getInstrumentation()
        // An emulator thinks it has a real keyboard, and hides this one. Reading to the end waits for the command to finish.
        val setting = device.uiAutomation.executeShellCommand("settings put secure show_ime_with_hard_keyboard 1")
        ParcelFileDescriptor.AutoCloseInputStream(setting).use { it.readBytes() }
        Thread.sleep(1000)
        setUp()
        page("location.hash = 'write'")
        waitFor("Get it out of your head.")
        var spot = floatArrayOf()
        val at = page("(() => { const r = document.getElementById('page').getBoundingClientRect(); return (r.left + 40) + ' ' + (r.top + 40); })()").trim('"').split(' ').map { it.toFloat() }
        app.onActivity {
            val web = it.getBridge().webView
            val corner = IntArray(2).also(web::getLocationOnScreen)
            val density = it.resources.displayMetrics.density
            spot = floatArrayOf(corner[0] + at[0] * density, corner[1] + at[1] * density)
        }
        val now = SystemClock.uptimeMillis()
        for ((wait, action) in listOf(0L to MotionEvent.ACTION_DOWN, 60L to MotionEvent.ACTION_UP)) {
            device.sendPointerSync(MotionEvent.obtain(now, now + wait, action, spot[0], spot[1], 0))
        }
        waitUntil("the page never noticed the keyboard") { page("document.documentElement.hasAttribute('data-typing')") == "true" }
        Thread.sleep(1000) // The keyboard slides in. Look at where things come to rest.
        assertEquals("the page forgot about the keyboard", "true", page("document.documentElement.hasAttribute('data-typing')"))
        assertEquals("the tabs are in the way", "\"none\"", page("getComputedStyle(document.querySelector('header nav')).display"))
        assertEquals("Get help went off the screen", "true", page("(() => { const r = document.querySelector('header a[href=\"#help\"]').getBoundingClientRect(); return r.height > 40 && r.top >= 0 && r.bottom < innerHeight; })()"))
    }

    @Test
    fun deletingEverythingDeletesTheFile() {
        setUp()
        write("Gone soon.")
        waitUntil("the words were never saved") { words.exists() }
        page("location.hash = 'yours'")
        tap("Delete everything")
        waitFor("This deletes everything you’ve written")
        tap("Delete everything")
        waitUntil("the file is still there") { !words.exists() }
    }
}
