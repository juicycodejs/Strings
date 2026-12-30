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

        // Every screen in Strings is a step in the web view's history, so the
        // back gesture, the Back button and the page's own Back all agree.
        onBackPressedDispatcher.addCallback(this) {
            val web = bridge?.webView
            if (web != null && web.canGoBack()) web.goBack() else moveTaskToBack(true)
        }
    }
}
