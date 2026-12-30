package io.github.juicycodejs.strings

import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import java.io.File
import java.security.KeyStore
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

/** Runs on a phone, because the key only exists inside one. */
@RunWith(AndroidJUnit4::class)
class VaultTest {
    private val file = File(InstrumentationRegistry.getInstrumentation().targetContext.noBackupFilesDir, "words-test")
    private fun vault() = Vault(file, "words-test")
    private val letter = "I still have your blue jumper. मुझे नींद नहीं आती 💙"

    @After
    fun tidy() = vault().erase()

    @Test
    fun startsEmpty() = assertNull(vault().open())

    @Test
    fun givesBackWhatWasSaved() {
        vault().save(letter)
        assertEquals(letter, vault().open()) // A new Vault, as if the app had been closed in between.
    }

    @Test
    fun keepsOnlyTheNewest() {
        vault().save("first")
        vault().save(letter)
        assertEquals(letter, vault().open())
    }

    @Test
    fun theFileCannotBeRead() {
        vault().save(letter)
        val raw = file.readBytes()
        assertFalse(String(raw, Charsets.UTF_8).contains("jumper"))
        vault().save(letter)
        assertNotEquals("the same words never look the same twice", raw.toList(), file.readBytes().toList())
    }

    @Test
    fun noticesTampering() {
        vault().save(letter)
        for (at in listOf(0, 5, 20, file.length().toInt() - 1)) {
            val raw = file.readBytes()
            file.writeBytes(raw.copyOf().also { it[at] = (it[at].toInt() xor 1).toByte() })
            assertThrows("byte $at", Exception::class.java) { vault().open() }
            file.writeBytes(raw)
        }
        assertEquals(letter, vault().open())
    }

    @Test
    fun saysSoWhenTheKeyIsGone() {
        vault().save(letter)
        KeyStore.getInstance("AndroidKeyStore").apply { load(null) }.deleteEntry("words-test")
        assertThrows(Exception::class.java) { vault().open() }
        assertTrue("and leaves the file for another try", file.exists())
    }

    @Test
    fun erasesTheFileAndTheKey() {
        vault().save(letter)
        vault().erase()
        assertFalse(file.exists())
        assertFalse(KeyStore.getInstance("AndroidKeyStore").apply { load(null) }.containsAlias("words-test"))
        assertNull(vault().open())
    }

    @Test
    fun holdsYearsOfWriting() {
        val long = letter.repeat(20_000)
        vault().save(long)
        assertEquals(long, vault().open())
    }
}
