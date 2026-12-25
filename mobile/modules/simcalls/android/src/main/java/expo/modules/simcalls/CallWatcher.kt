package expo.modules.simcalls

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.telecom.Call
import android.telecom.CallScreeningService
import org.json.JSONArray
import org.json.JSONObject

private const val MOST = 200
private const val KEPT = 30L * 86_400_000 // 30 days

/** The list stays in the app's own storage on this phone. */
internal class CallList(context: Context) {
  private val store = context.getSharedPreferences("simcalls", Context.MODE_PRIVATE)
  var on get() = store.getBoolean("on", false); set(value) = store.edit().putBoolean("on", value).apply()
  /** The person has an AI number, so the AI can be added to a call. */
  var invite get() = store.getBoolean("invite", false); set(value) = store.edit().putBoolean("invite", value).apply()

  fun read(): String = store.getString("calls", null) ?: "[]"

  fun add(number: String?, now: Long) = synchronized(CallList::class.java) {
    val old = runCatching { JSONArray(read()) }.getOrDefault(JSONArray())
    val calls = JSONArray().put(JSONObject().put("number", number ?: JSONObject.NULL).put("at", now))
    for (i in 0 until minOf(old.length(), MOST - 1)) old.optJSONObject(i)?.takeIf { now - it.optLong("at") < KEPT }?.let(calls::put)
    store.edit().putString("calls", calls.toString()).commit()
  }

  fun clear() = store.edit().remove("calls").apply()
  fun forget() = store.edit().clear().apply()
}

/** Android tells the chosen app about each incoming call before it rings. Every call is let through: nothing is blocked, answered or recorded. */
class CallWatcher : CallScreeningService() {
  override fun onScreenCall(call: Call.Details) {
    if (Build.VERSION.SDK_INT < 29 || call.callDirection != Call.Details.DIRECTION_INCOMING) return
    respondToCall(call, CallResponse.Builder().build())
    val list = CallList(this)
    if (!list.on) return
    list.add(call.handle?.schemeSpecificPart?.takeIf { it.isNotBlank() }, System.currentTimeMillis())
    if (list.invite) runCatching { invite() }
  }

  private fun invite() {
    if (Build.VERSION.SDK_INT < 29) return
    val manager = getSystemService(NotificationManager::class.java)
    manager.createNotificationChannel(NotificationChannel("simcalls", "Calls on your SIM", NotificationManager.IMPORTANCE_DEFAULT).apply { setSound(null, null) })
    val open = Intent(Intent.ACTION_VIEW, Uri.parse("askbycall://assistant/join")).setPackage(packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    // The number is left out, because this can show on a locked phone.
    val note = Notification.Builder(this, "simcalls")
      .setSmallIcon(android.R.drawable.stat_sys_phone_call).setContentTitle("Call on your SIM").setContentText("After you answer, tap here to add your AI for notes")
      .setContentIntent(PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
      .setAutoCancel(true).setTimeoutAfter(15 * 60_000L).build()
    manager.notify(1, note)
  }
}
