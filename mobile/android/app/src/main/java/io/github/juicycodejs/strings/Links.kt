package io.github.juicycodejs.strings

/** Everything Strings ever opens outside itself: a call, a text, WhatsApp, and a list of helplines. */
object Links {
    private val SITES = setOf("wa.me", "findahelpline.com")

    fun allowed(scheme: String?, host: String?): Boolean = when (scheme?.lowercase()) {
        "tel", "sms" -> true
        "https" -> host?.lowercase() in SITES
        else -> false
    }
}
