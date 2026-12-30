package io.github.juicycodejs.strings

import android.os.Bundle
import android.view.WindowManager.LayoutParams.FLAG_SECURE
import androidx.activity.addCallback
import androidx.activity.enableEdgeToEdge
import com.getcapacitor.BridgeActivity

class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        // Hidden until a screen says there's nothing private on it.
        window.setFlags(FLAG_SECURE, FLAG_SECURE)
        registerPlugin(ShellPlugin::class.java)
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        // The page knows whether there's a step to go back to. The web view would
        // skip any step it didn't see a finger make, and leave the app instead.
        onBackPressedDispatcher.addCallback(this) {
            val web = bridge?.webView
            if (web == null) {
                moveTaskToBack(true)
            } else {
                web.evaluateJavascript("window.stepBack ? stepBack() : false") { stepped -> if (stepped != "true") moveTaskToBack(true) }
            }
        }
    }
}
