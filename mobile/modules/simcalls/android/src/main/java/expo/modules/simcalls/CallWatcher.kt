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
import java.net.HttpURLConnection
import java.net.URL
import kotlin.concurrent.thread

private const val MOST = 200
private const val KEPT = 30L * 86_400_000 // 30 days

/** The list stays in the app's own storage on this phone. */
internal class CallList(context: Context) {
  private val store = context.getSharedPreferences("simcalls", Context.MODE_PRIVATE)
  var on get() = store.getBoolean("on", false); set(value) = store.edit().putBoolean("on", value).apply()
  /** The person has an AI number, so the AI can be added to a call. */
  var invite get() = store.getBoolean("invite", false); set(value) = store.edit().putBoolean("invite", value).apply()

  /** The person wants calls to skip the phone while they are busy. Only useful when their phone company forwards declined calls to the AI. */
  var straight get() = store.getBoolean("straight", false); set(value) = store.edit().putBoolean("straight", value).apply()
  /** The person said that their phone company forwards missed calls to the AI. */
  var forwarded get() = store.getBoolean("forwarded", false); set(value) = store.edit().putBoolean("forwarded", value).apply()
  /** The SIM that people call, as Android names it. Empty until the person chooses. */
  var sim get() = store.getString("sim", null) ?: ""; set(value) = store.edit().putString("sim", value).apply()
  /** The time their busy message ends. 0 when they are free. */
  var busyUntil get() = store.getLong("busyUntil", 0); set(value) = store.edit().putLong("busyUntil", value).apply()
  /** Where to tell who is ringing, and the key for it. Set only when the person lets the shared AI number answer their calls. */
  val server get() = store.getString("server", null)
  val key get() = store.getString("key", null)
  fun tell(server: String, key: String) = store.edit().putString("server", server).putString("key", key).apply()
  fun stopTelling() = store.edit().remove("server").remove("key").apply()

  fun sendsToAi(now: Long) = on && straight && now < busyUntil

  fun read(): String = store.getString("calls", null) ?: "[]"

  fun add(number: String?, now: Long, sent: Boolean) = synchronized(CallList::class.java) {
    val old = runCatching { JSONArray(read()) }.getOrDefault(JSONArray())
    val calls = JSONArray().put(JSONObject().put("number", number ?: JSONObject.NULL).put("at", now).put("sent", sent))
    for (i in 0 until minOf(old.length(), MOST - 1)) old.optJSONObject(i)?.takeIf { now - it.optLong("at") < KEPT }?.let(calls::put)
    store.edit().putString("calls", calls.toString()).commit()
  }

  fun clear() = store.edit().remove("calls").apply()
  fun forget() = store.edit().clear().apply()
}

/**
 * Android tells the chosen app about each incoming call before it rings. Calls are let through, except while the person is busy and
 * chose to send them to their AI: then the phone declines them, and the phone company forwards them. Nothing is answered or recorded here.
 * With the shared AI number, our server is told who is ringing, so the AI knows whose forwarded call it gets.
 */
class CallWatcher : CallScreeningService() {
  override fun onScreenCall(call: Call.Details) {
    if (Build.VERSION.SDK_INT < 29 || call.callDirection != Call.Details.DIRECTION_INCOMING) return
    val list = CallList(this)
    val now = System.currentTimeMillis()
    val send = list.sendsToAi(now)
    val number = call.handle?.schemeSpecificPart?.takeIf { it.isNotBlank() }
    // A declined call counts as "busy" for the phone company. It stays in the phone's own call list.
    val answer = { respondToCall(call, CallResponse.Builder().apply { if (send) setDisallowCall(true).setRejectCall(true) }.build()) }
    if (list.on && number != null && list.key != null) thread(name = "askbycall-tell") {
      // The phone rings after a moment at most. A call that goes straight to the AI waits longer, because the server must know first. Android gives 5 seconds.
      val telling = thread(name = "askbycall-send") { if (!tell(list, number)) tell(list, number) }
      telling.join(if (send) 3_500 else 1_000)
      answer()
    } else answer()
    if (!list.on) return
    list.add(number, now, send)
    if (list.invite && !send) runCatching { invite() }
  }

  /** True when there is no need to try again. */
  private fun tell(list: CallList, number: String): Boolean {
    val connection = runCatching { URL("${list.server}/api/ring").openConnection() as HttpURLConnection }.getOrNull() ?: return true
    return try {
      connection.requestMethod = "POST"
      connection.connectTimeout = 3_000
      connection.readTimeout = 3_000
      connection.doOutput = true
      connection.setRequestProperty("Authorization", "Bearer ${list.key}")
      connection.setRequestProperty("Content-Type", "application/json")
      connection.outputStream.use { it.write(JSONObject().put("caller", number).toString().toByteArray()) }
      when (connection.responseCode) {
        401 -> true.also { list.stopTelling() } // The account is gone, or this key was replaced. The app shows that it is off.
        else -> connection.responseCode < 500
      }
    } catch (_: Exception) { false } finally { connection.disconnect() }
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
