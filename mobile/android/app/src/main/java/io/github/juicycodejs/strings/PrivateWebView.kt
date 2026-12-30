package io.github.juicycodejs.strings

import android.content.Context
import android.os.Build
import android.util.AttributeSet
import android.view.MotionEvent
import android.view.View
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputConnection
import android.widget.Toast
import com.getcapacitor.CapacitorWebView

/** A web view that gives away as little as it can about what's written in it. */
class PrivateWebView(context: Context, attrs: AttributeSet?) : CapacitorWebView(context, attrs) {
    /** True on screens where one tap can delete or replace everything. */
    var guarded = false

    init {
        importantForAutofill = View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            setImportantForContentCapture(View.IMPORTANT_FOR_CONTENT_CAPTURE_NO_EXCLUDE_DESCENDANTS)
        }
        // Stalkerware often reads the screen by posing as an accessibility service.
        // From Android 14, only real ones such as TalkBack can read this.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            setAccessibilityDataSensitive(View.ACCESSIBILITY_DATA_SENSITIVE_YES)
        }
    }

    /** Asks the keyboard not to learn from what's typed. */
    override fun onCreateInputConnection(outAttrs: EditorInfo): InputConnection? {
        val connection = super.onCreateInputConnection(outAttrs)
        outAttrs.imeOptions = outAttrs.imeOptions or EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING
        return connection
    }

    /**
     * Ignores taps that pass through another app's window, but only on the
     * guarded screens. Plenty of people dim their phone at night with an app
     * that covers the screen, and Get help must never stop working for them.
     */
    override fun onFilterTouchEventForSecurity(event: MotionEvent): Boolean {
        if (guarded && event.flags and MotionEvent.FLAG_WINDOW_IS_OBSCURED != 0) {
            if (event.actionMasked == MotionEvent.ACTION_DOWN) Toast.makeText(context, R.string.covered, Toast.LENGTH_LONG).show()
            return false
        }
        return super.onFilterTouchEventForSecurity(event)
    }
}
