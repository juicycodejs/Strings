package io.github.juicycodejs.strings

import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ClipDescription
import android.content.ClipboardManager
import android.content.Intent
import android.net.Uri
import android.os.PersistableBundle
import android.view.WindowManager.LayoutParams.FLAG_SECURE
import android.webkit.CookieManager
import android.webkit.WebSettings
import androidx.activity.result.ActivityResult
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import java.io.File
import java.io.IOException
import org.json.JSONObject

/** Android's half of what's described in mobile/src/shell.ts. */
@CapacitorPlugin(name = "Shell")
class ShellPlugin : Plugin() {
    private lateinit var vault: Vault

    /** Runs before the first page loads. */
    override fun load() {
        vault = Vault(File(context.noBackupFilesDir, "words"))
        CookieManager.getInstance().setAcceptCookie(false)
        // What people write goes to the vault, so the web view gets nowhere of its own to keep things.
        bridge.webView.settings.apply {
            domStorageEnabled = false
            cacheMode = WebSettings.LOAD_NO_CACHE
            allowFileAccess = false
            allowContentAccess = false
            javaScriptCanOpenWindowsAutomatically = false
            setGeolocationEnabled(false)
            textZoom = 100 // The page asks for the text size and grows with it. See textSize.
        }
    }

    /** Null lets our own pages load. Anything else either opens in another app or goes nowhere. */
    override fun shouldOverrideLoad(url: Uri): Boolean? {
        if ("${url.scheme}://${url.authority}" == bridge.localUrl) return null
        if (Links.allowed(url.scheme, url.host)) {
            // The dialler opens with the number filled in. Calling is still up to them.
            val action = if (url.scheme.equals("tel", ignoreCase = true)) Intent.ACTION_DIAL else Intent.ACTION_VIEW
            try {
                context.startActivity(Intent(action, url).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            } catch (_: ActivityNotFoundException) {
                // No app for it, such as a tablet that can't make calls. The number is on the screen.
            }
        }
        return true
    }

    @PluginMethod
    fun open(call: PluginCall) = answer(call) { JSObject().put("text", vault.open() ?: JSONObject.NULL) }

    @PluginMethod
    fun save(call: PluginCall) = answer(call) { vault.save(call.getString("text")!!); JSObject() }

    @PluginMethod
    fun erase(call: PluginCall) = answer(call) { vault.erase(); JSObject() }

    @PluginMethod
    fun screen(call: PluginCall) {
        activity.runOnUiThread {
            activity.window.setFlags(if (call.getBoolean("hidden", true)!!) FLAG_SECURE else 0, FLAG_SECURE)
            (bridge.webView as PrivateWebView).guarded = call.getBoolean("guarded", false)!!
            call.resolve()
        }
    }

    /**
     * Older web views stop short of the clock and the home bar. What shows there
     * should look like the same sky. This has to stay a plain colour: giving the
     * window any other background makes Android forget the room it keeps for the
     * clock and the keyboard, and the page slides underneath them.
     */
    @PluginMethod
    fun sky(call: PluginCall) {
        activity.runOnUiThread {
            activity.window.decorView.setBackgroundColor(call.getInt("top")!!)
            call.resolve()
        }
    }

    @PluginMethod
    fun textSize(call: PluginCall) = answer(call) { JSObject().put("scale", context.resources.configuration.fontScale.toDouble()) }

    /** Marked private, so Android 13 and newer don't show it in a pop-up or keep it for long. Older ones ignore the mark. */
    @SuppressLint("InlinedApi")
    @PluginMethod
    fun copy(call: PluginCall) = answer(call) {
        val clip = ClipData.newPlainText("Strings", call.getString("text")!!)
        clip.description.extras = PersistableBundle().apply { putBoolean(ClipDescription.EXTRA_IS_SENSITIVE, true) }
        context.getSystemService(ClipboardManager::class.java).setPrimaryClip(clip)
        JSObject()
    }

    /** They choose where it goes, so no unlocked copy is ever left lying around in the app. */
    @PluginMethod
    fun hand(call: PluginCall) {
        val choose = Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType("application/json")
            .putExtra(Intent.EXTRA_TITLE, call.getString("name"))
        try {
            startActivityForResult(call, choose, "handed")
        } catch (_: ActivityNotFoundException) {
            call.reject("nowhere to save")
        }
    }

    @ActivityCallback
    private fun handed(call: PluginCall?, result: ActivityResult) {
        val to = result.data?.data
        if (call == null) return
        if (result.resultCode != Activity.RESULT_OK || to == null) return call.resolve(JSObject().put("saved", false))
        execute {
            answer(call) {
                (context.contentResolver.openOutputStream(to, "wt") ?: throw IOException("nowhere to write"))
                    .use { it.write(call.getString("text")!!.toByteArray(Charsets.UTF_8)) }
                JSObject().put("saved", true)
            }
        }
    }

    /** Says that something failed, and never what was being saved at the time. */
    private fun answer(call: PluginCall, work: () -> JSObject) {
        try {
            call.resolve(work())
        } catch (e: Exception) {
            call.reject(e.javaClass.simpleName)
        }
    }
}
