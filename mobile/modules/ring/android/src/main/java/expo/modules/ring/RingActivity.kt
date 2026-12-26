package expo.modules.ring

import android.app.Activity
import android.app.KeyguardManager
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView

/** The ringing screen, also over the lock screen. It is plain Android, so it is there at once, before the app has started. */
class RingActivity : Activity() {
  private val clock = Handler(Looper.getMainLooper())
  private var id = ""
  // Closes itself when the ringing was answered or stopped somewhere else.
  private val look = object : Runnable { override fun run() { if (Ringer.ringing != id) finish() else clock.postDelayed(this, 300) } }

  override fun onCreate(state: Bundle?) {
    super.onCreate(state)
    if (Build.VERSION.SDK_INT >= 27) { setShowWhenLocked(true); setTurnScreenOn(true) }
    else @Suppress("DEPRECATION") window.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON)
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    setContentView(page())
    take(intent)
  }

  override fun onNewIntent(intent: Intent) { super.onNewIntent(intent); take(intent) }

  private fun take(intent: Intent) {
    id = intent.getStringExtra("id") ?: return finish()
    clock.removeCallbacks(look)
    if (intent.getBooleanExtra("answer", false)) answer() else clock.post(look)
  }

  private fun answer() {
    clock.removeCallbacks(look)
    Ringer.stop(this)
    val go = { startActivity(Ringer.talk(this, id)); finish() }
    val lock = getSystemService(KeyguardManager::class.java)
    // The talk is private, so a locked phone asks for its lock first.
    if (Build.VERSION.SDK_INT >= 26 && lock.isKeyguardLocked) lock.requestDismissKeyguard(this, object : KeyguardManager.KeyguardDismissCallback() {
      override fun onDismissSucceeded() { go() }
      override fun onDismissCancelled() { later() }
      override fun onDismissError() { go() }
    }) else go()
  }

  /** Not answered after all. The app shows it on its home page. */
  private fun later() { Ringer.stop(this); finish() }

  override fun onDestroy() { clock.removeCallbacksAndMessages(null); super.onDestroy() }

  private fun dp(size: Int) = (size * resources.displayMetrics.density).toInt()

  private fun words(text: String, size: Float, color: String, bold: Boolean = false) = TextView(this).apply {
    this.text = text; textSize = size; setTextColor(Color.parseColor(color)); gravity = Gravity.CENTER
    if (bold) typeface = Typeface.DEFAULT_BOLD
  }

  private fun round(label: String, icon: Int, color: Int, act: () -> Unit) = LinearLayout(this).apply {
    orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER_HORIZONTAL; contentDescription = label; isClickable = true; isFocusable = true
    setOnClickListener { act() }
    addView(ImageView(context).apply {
      setImageResource(icon); setColorFilter(Color.WHITE); setPadding(dp(22), dp(22), dp(22), dp(22))
      background = GradientDrawable().apply { shape = GradientDrawable.OVAL; setColor(color) }
      importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
    }, LinearLayout.LayoutParams(dp(76), dp(76)))
    addView(words(label, 17f, "#14213D", true).apply { setPadding(0, dp(10), 0, 0); importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO })
  }

  private fun page() = LinearLayout(this).apply {
    orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER_HORIZONTAL
    setBackgroundColor(Color.parseColor("#F2F6FE"))
    setPadding(dp(24), dp(96), dp(24), dp(72))
    addView(ImageView(context).apply { setImageDrawable(applicationInfo.loadIcon(packageManager)) }, LinearLayout.LayoutParams(dp(112), dp(112)))
    addView(words("AskByCall", 16f, "#1D65E5", true).apply { setPadding(0, dp(20), 0, dp(6)) })
    addView(words(Ringer.TITLE, 28f, "#14213D", true))
    addView(words(Ringer.TEXT, 17f, "#294488").apply { setPadding(0, dp(10), 0, 0) })
    addView(View(context), LinearLayout.LayoutParams(0, 0, 1f))
    addView(LinearLayout(context).apply {
      gravity = Gravity.CENTER
      val half = { LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f) }
      addView(round("Not now", android.R.drawable.ic_menu_close_clear_cancel, Color.parseColor("#D92D3A")) { later() }, half())
      addView(round("Answer", android.R.drawable.stat_sys_phone_call, Color.parseColor("#0F7A4C")) { answer() }, half())
    }, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT))
  }
}
