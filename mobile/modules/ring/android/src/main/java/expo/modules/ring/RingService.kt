package expo.modules.ring

import android.app.Service
import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import kotlin.concurrent.thread

private const val JOB = 7312
private const val LONGEST = 10 * 60_000L
private const val PAUSE = 3_000L

/** Runs only while the AI makes a call, so the phone rings within seconds of its end. */
class RingService : Service() {
  @Volatile private var working = false

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (Build.VERSION.SDK_INT >= 29) startForeground(WAIT_NOTE, Ringer.waiting(this), ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC) else startForeground(WAIT_NOTE, Ringer.waiting(this))
    if (!working) {
      working = true
      thread(name = "askbycall-ring") {
        val until = System.currentTimeMillis() + LONGEST
        while (working && System.currentTimeMillis() < until) {
          val now = Ringer.ask(this)
          if (now?.ring != null) { Ringer.ringAndWait(this, now.ring); break }
          if (now != null && !now.busy) break
          Thread.sleep(PAUSE)
        }
        working = false
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
      }
    }
    return START_NOT_STICKY
  }

  // Android allows this kind of work only for some hours a day.
  override fun onTimeout(startId: Int, fgsType: Int) { working = false; stopSelf() }
  override fun onDestroy() { working = false; super.onDestroy() }
}

/** Looks now and then, for calls that the AI answered while nobody was looking. Android decides the exact moment, at least 15 minutes apart. */
class RingJob : JobService() {
  override fun onStartJob(job: JobParameters): Boolean {
    thread(name = "askbycall-look") {
      Ringer.ask(this)?.ring?.let { Ringer.ringAndWait(this, it) }
      jobFinished(job, false)
    }
    return true
  }
  override fun onStopJob(job: JobParameters) = false

  companion object {
    fun plan(context: Context) {
      val job = JobInfo.Builder(JOB, ComponentName(context, RingJob::class.java)).setPeriodic(15 * 60_000L).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true).build()
      runCatching { context.getSystemService(JobScheduler::class.java).schedule(job) }
    }
    fun cancel(context: Context) = context.getSystemService(JobScheduler::class.java).cancel(JOB)
  }
}

/** "Not now". The result stays on the home page of the app. */
class RingReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) = Ringer.stop(context)
}
