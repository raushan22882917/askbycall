package expo.modules.ring

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Person
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

internal const val RING_NOTE = 41
internal const val WAIT_NOTE = 42
private const val RING_TIME = 45_000L
private const val RINGS = "ring"
private const val QUIET = "ring-quiet"

/** The key and what has already rung stay in the app's own storage on this phone. */
internal class RingStore(context: Context) {
  private val store = context.getSharedPreferences("ring", Context.MODE_PRIVATE)
  val server get() = store.getString("server", null)
  val key get() = store.getString("key", null)
  fun save(server: String, key: String) = store.edit().putString("server", server).putString("key", key).apply()
  fun forget() = store.edit().clear().apply()

  /** True only the first time, so one result never rings twice. */
  fun firstTime(id: String): Boolean = synchronized(RingStore::class.java) {
    val rung = (store.getString("rung", null) ?: "").split(",").filter { it.isNotEmpty() }
    if (id in rung) return false
    store.edit().putString("rung", (listOf(id) + rung).take(20).joinToString(",")).commit()
    true
  }
}

internal class Now(val ring: String?, val busy: Boolean)

internal object Ringer {
  /** The id that rings now, or null once the person has chosen. */
  @Volatile var ringing: String? = null

  /** Asks our server. Null when there is no internet. The key opens nothing else. */
  fun ask(context: Context): Now? {
    val store = RingStore(context)
    val server = store.server ?: return Now(null, false)
    val connection = URL("$server/api/ring").openConnection() as HttpURLConnection
    return try {
      connection.connectTimeout = 10_000
      connection.readTimeout = 10_000
      connection.setRequestProperty("Authorization", "Bearer ${store.key}")
      when (connection.responseCode) {
        200 -> JSONObject(connection.inputStream.bufferedReader().use { it.readText() }).let { Now(if (it.isNull("ring")) null else it.getString("ring"), it.optBoolean("busy")) }
        401 -> Now(null, false).also { store.forget() } // The account is gone, or this phone was replaced.
        else -> null
      }
    } catch (_: Exception) { null } finally { connection.disconnect() }
  }

  fun channels(context: Context) {
    val manager = context.getSystemService(NotificationManager::class.java)
    val tone = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build()
    manager.createNotificationChannel(NotificationChannel(RINGS, "Your AI rings you", NotificationManager.IMPORTANCE_HIGH).apply {
      description = "Rings like a call when your AI has a result"
      setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE), tone)
      enableVibration(true)
      vibrationPattern = longArrayOf(0, 900, 700, 900, 700)
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    })
    manager.createNotificationChannel(NotificationChannel(QUIET, "Your AI is working", NotificationManager.IMPORTANCE_LOW))
  }

  /** Rings until the person chooses, or for 45 seconds. No name or result is shown, because the phone may be locked. Runs on a worker thread. */
  fun ringAndWait(context: Context, id: String) {
    if (!RingStore(context).firstTime(id)) return
    channels(context)
    val manager = context.getSystemService(NotificationManager::class.java)
    val open = screen(context, id, false, 1)
    val answer = screen(context, id, true, 2)
    val later = PendingIntent.getBroadcast(context, 3, Intent(context, RingReceiver::class.java).putExtra("id", id), FLAGS)
    val note = Notification.Builder(context, RINGS)
      .setSmallIcon(android.R.drawable.stat_sys_phone_call).setContentTitle(TITLE).setContentText(TEXT).setContentIntent(open).setFullScreenIntent(open, true)
      .setCategory(Notification.CATEGORY_CALL).setVisibility(Notification.VISIBILITY_PUBLIC).setOngoing(true).setColor(BLUE).setTimeoutAfter(RING_TIME)
      .apply {
        if (Build.VERSION.SDK_INT >= 31) setStyle(Notification.CallStyle.forIncomingCall(Person.Builder().setName(TITLE).setImportant(true).build(), later, answer).setVerificationText(TEXT))
        else @Suppress("DEPRECATION") { addAction(0, "Not now", later); addAction(0, "Answer", answer) }
      }.build().apply { flags = flags or Notification.FLAG_INSISTENT }
    ringing = id
    runCatching { manager.notify(RING_NOTE, note) }
    val until = System.currentTimeMillis() + RING_TIME
    while (ringing == id && System.currentTimeMillis() < until) Thread.sleep(200)
    val missed = ringing == id
    if (missed) stop(context)
    if (missed) runCatching {
      manager.notify(RING_NOTE, Notification.Builder(context, QUIET).setSmallIcon(android.R.drawable.stat_notify_missed_call).setContentTitle("Your AI tried to reach you").setContentText("Tap to hear the result")
        .setContentIntent(PendingIntent.getActivity(context, 4, talk(context, id), FLAGS)).setColor(BLUE).setAutoCancel(true).build())
    }
  }

  fun stop(context: Context) {
    ringing = null
    context.getSystemService(NotificationManager::class.java).cancel(RING_NOTE)
  }

  /** The page in the app where the talk starts. */
  fun talk(context: Context, id: String): Intent =
    Intent(Intent.ACTION_VIEW, Uri.parse("askbycall://assistant/callback/$id")).setPackage(context.packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)

  fun waiting(context: Context): Notification {
    channels(context)
    val app = context.packageManager.getLaunchIntentForPackage(context.packageName)
    return Notification.Builder(context, QUIET).setSmallIcon(android.R.drawable.stat_sys_phone_call).setContentTitle("Your AI is on the call").setContentText("Your phone rings when it is done").setColor(BLUE).setOngoing(true)
      .apply { app?.let { setContentIntent(PendingIntent.getActivity(context, 5, it, FLAGS)) } }.build()
  }

  private fun screen(context: Context, id: String, answer: Boolean, code: Int) =
    PendingIntent.getActivity(context, code, Intent(context, RingActivity::class.java).putExtra("id", id).putExtra("answer", answer).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), FLAGS)

  const val TITLE = "Your AI assistant"
  const val TEXT = "Your call is finished. Hear the result"
  const val BLUE = 0xFF1D65E5.toInt()
  private const val FLAGS = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
}
