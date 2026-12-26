package expo.modules.simcalls

import android.app.role.RoleManager
import android.content.Context
import android.os.Build
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val ASK = 7311

class SimCallsModule : Module() {
  private val context: Context get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()
  private var asking: Promise? = null

  private fun roles() = if (Build.VERSION.SDK_INT >= 29) context.getSystemService(RoleManager::class.java)?.takeIf { it.isRoleAvailable(RoleManager.ROLE_CALL_SCREENING) } else null
  private fun chosen() = Build.VERSION.SDK_INT >= 29 && roles()?.isRoleHeld(RoleManager.ROLE_CALL_SCREENING) == true

  override fun definition() = ModuleDefinition {
    Name("SimCalls")

    Function("isPossible") { roles() != null }
    Function("isOn") { chosen() && CallList(context).on }
    Function("read") { CallList(context).read() }
    Function("clear") { CallList(context).clear() }
    Function("forget") { CallList(context).forget() }
    Function("setInvite") { on: Boolean -> CallList(context).invite = on }
    Function("isStraight") { CallList(context).straight }
    Function("setStraight") { on: Boolean -> CallList(context).straight = on }
    // Milliseconds. 0 means free, and a negative number means busy without an end.
    Function("setBusyUntil") { until: Double -> CallList(context).busyUntil = if (until < 0) Long.MAX_VALUE else until.toLong() }
    Function("turnOff") { CallList(context).on = false }

    // Android asks the person itself. The answer is true when they chose this app.
    AsyncFunction("turnOn") { promise: Promise ->
      val manager = roles()
      val activity = appContext.currentActivity
      if (Build.VERSION.SDK_INT < 29 || manager == null || activity == null) promise.resolve(false)
      else if (chosen()) {
        CallList(context).on = true
        promise.resolve(true)
      } else {
        asking?.resolve(false)
        asking = promise
        activity.startActivityForResult(manager.createRequestRoleIntent(RoleManager.ROLE_CALL_SCREENING), ASK)
      }
    }
    OnActivityResult { _, payload ->
      if (payload.requestCode == ASK) {
        val yes = chosen()
        if (yes) CallList(context).on = true
        asking?.resolve(yes)
        asking = null
      }
    }
  }
}
