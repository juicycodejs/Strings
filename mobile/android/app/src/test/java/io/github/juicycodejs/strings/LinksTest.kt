package io.github.juicycodejs.strings

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class LinksTest {
    @Test
    fun opensWhatStringsUses() {
        for ((scheme, host) in listOf("tel" to null, "sms" to null, "https" to "wa.me", "https" to "findahelpline.com", "HTTPS" to "WA.ME")) {
            assertTrue("$scheme $host", Links.allowed(scheme, host))
        }
    }

    @Test
    fun opensNothingElse() {
        for ((scheme, host) in listOf(
            "http" to "wa.me", "https" to "wa.me.evil.com", "https" to "evil-wa.me", "https" to "example.com", "https" to null,
            "javascript" to null, "file" to "", "content" to "contacts", "intent" to "wa.me", "market" to "details", null to "wa.me",
        )) {
            assertFalse("$scheme $host", Links.allowed(scheme, host))
        }
    }
}
