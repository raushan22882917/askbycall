package expo.modules.ring

import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class RingModule : Module() {
  private val context: Context get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("Ring")

    Function("turnOn") { server: String, key: String -> RingStore(context).save(server, key); RingJob.plan(context) }
    Function("isOn") { RingStore(context).key != null }
    Function("turnOff") {
      RingStore(context).forget()
      RingJob.cancel(context)
      context.stopService(Intent(context, RingService::class.java))
      Ringer.stop(context)
    }
    Function("watch") { runCatching { context.startForegroundService(Intent(context, RingService::class.java)) }.isSuccess }
    Function("answered") { id: String -> RingStore(context).firstTime(id); Ringer.stop(context) }
    Function("canFill") { Build.VERSION.SDK_INT < 34 || context.getSystemService(NotificationManager::class.java).canUseFullScreenIntent() }
    Function("askFill") {
      if (Build.VERSION.SDK_INT >= 34) appContext.currentActivity?.startActivity(Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:${context.packageName}")))
    }
  }
}
