package expo.modules.simcalls

import android.Manifest
import android.app.Activity
import android.app.role.RoleManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.ContactsContract.CommonDataKinds.Phone
import android.telecom.TelecomManager
import android.telephony.SubscriptionManager
import android.telephony.TelephonyManager
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val ASK = 7311
private const val PICK = 7312
/** Only the codes that switch forwarding on or off. This app never calls a person. */
private val FORWARDING = Regex("""\*\*004\*\+91[1-9]\d{9}#|##004#""")

class SimCallsModule : Module() {
  private val context: Context get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()
  private var asking: Promise? = null
  private var picking: Promise? = null
  private fun may(permission: String) = context.checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED
  private fun sims() = if (may(Manifest.permission.READ_PHONE_STATE)) runCatching { context.getSystemService(TelecomManager::class.java).callCapablePhoneAccounts }.getOrNull().orEmpty() else emptyList()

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
    Function("tell") { server: String, key: String -> CallList(context).tell(server, key) }
    Function("isTelling") { chosen() && CallList(context).let { it.on && it.key != null } }
    Function("stopTelling") { CallList(context).stopTelling() }
    Function("turnOff") { CallList(context).on = false }

    Function("isForwarded") { CallList(context).forwarded }
    Function("setForwarded") { on: Boolean -> CallList(context).forwarded = on }
    Function("sims") {
      val manager = context.getSystemService(SubscriptionManager::class.java)
      val cards = if (may(Manifest.permission.READ_PHONE_STATE)) runCatching { manager.activeSubscriptionInfoList }.getOrNull().orEmpty() else emptyList()
      sims().mapIndexed { i, sim ->
        val number = if (Build.VERSION.SDK_INT >= 30) runCatching { context.getSystemService(TelephonyManager::class.java).getSubscriptionId(sim) }.getOrNull() else sim.id.toIntOrNull()
        val card = cards.find { it.subscriptionId == number }
        val slot = (card?.simSlotIndex ?: i) + 1
        val carrier = card?.carrierName?.toString()?.trim().orEmpty()
        // Many SIMs do not know their own number. Then it is empty.
        @Suppress("DEPRECATION")
        val own = if (card != null && may(Manifest.permission.READ_PHONE_NUMBERS)) runCatching { if (Build.VERSION.SDK_INT >= 33) manager.getPhoneNumber(card.subscriptionId) else card.number }.getOrNull().orEmpty() else ""
        mapOf("id" to sim.id, "slot" to slot, "carrier" to carrier, "number" to own, "name" to if (carrier.isEmpty()) "SIM $slot" else "SIM $slot, $carrier")
      }
    }
    Function("chosenSim") { CallList(context).sim }
    Function("setChosenSim") { id: String -> CallList(context).sim = id }
    // The phone sends the code to the phone company and shows its answer. The person does not need to press call again.
    Function("dialCode") { code: String, sim: String ->
      val activity = appContext.currentActivity
      if (activity == null || !FORWARDING.matches(code) || !may(Manifest.permission.CALL_PHONE)) false
      else runCatching {
        val dial = Intent(Intent.ACTION_CALL, Uri.fromParts("tel", code, null))
        sims().find { it.id == sim }?.let { dial.putExtra(TelecomManager.EXTRA_PHONE_ACCOUNT_HANDLE, it) }
        activity.startActivity(dial)
      }.isSuccess
    }
    // Android's own contact list. The app gets only the one number that the person taps.
    AsyncFunction("pickContact") { promise: Promise ->
      val activity = appContext.currentActivity
      if (activity == null) promise.resolve(null)
      else {
        picking?.resolve(null)
        picking = promise
        runCatching { activity.startActivityForResult(Intent(Intent.ACTION_PICK, Phone.CONTENT_URI), PICK) }.onFailure { picking = null; promise.resolve(null) }
      }
    }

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
      if (payload.requestCode == PICK) {
        val chosen = payload.data?.data?.takeIf { payload.resultCode == Activity.RESULT_OK }?.let { row ->
          runCatching {
            context.contentResolver.query(row, arrayOf(Phone.DISPLAY_NAME, Phone.NUMBER), null, null, null)?.use { if (it.moveToFirst()) mapOf("name" to (it.getString(0) ?: ""), "phone" to (it.getString(1) ?: "")) else null }
          }.getOrNull()
        }
        picking?.resolve(chosen)
        picking = null
      }
      if (payload.requestCode == ASK) {
        val yes = chosen()
        if (yes) CallList(context).on = true
        asking?.resolve(yes)
        asking = null
      }
    }
  }
}
