package expo.modules.spendsync

import android.Manifest
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.provider.Settings
import android.provider.Telephony
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.lang.ref.WeakReference

class SpendSyncModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw CodedException("ERR_CONTEXT", "The app is not ready.", null)

  override fun definition() = ModuleDefinition {
    Name("SpendSync")
    Events("onMessage")
    OnCreate { active = WeakReference(this@SpendSyncModule) }
    OnDestroy { active = null }

    Function("isSmsGranted") { granted(Manifest.permission.READ_SMS) && granted(Manifest.permission.RECEIVE_SMS) }
    Function("isNotificationAccessGranted") {
      val listeners = Settings.Secure.getString(context.contentResolver, "enabled_notification_listeners") ?: ""
      listeners.split(":").any { ComponentName.unflattenFromString(it)?.packageName == context.packageName }
    }
    Function("openNotificationAccess") {
      context.startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }
    Function("setSource") { source: String, on: Boolean -> SecureQueue.setOn(context, source, on) }

    AsyncFunction("readSms") { since: Double, limit: Int -> readInbox(since.toLong(), limit.coerceIn(1, 20000)) }
    AsyncFunction("peekQueue") { SecureQueue.peek(context) }
    AsyncFunction("removeFromQueue") { ids: List<String> -> SecureQueue.remove(context, ids) }
    AsyncFunction("clearQueue") { SecureQueue.clear(context) }
  }

  private fun granted(permission: String) = context.checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED

  private fun readInbox(since: Long, limit: Int): List<Map<String, Any>> {
    if (!granted(Manifest.permission.READ_SMS)) throw CodedException("ERR_SMS_PERMISSION", "SMS access has not been allowed.", null)
    val out = mutableListOf<Map<String, Any>>()
    val columns = arrayOf(Telephony.Sms.ADDRESS, Telephony.Sms.BODY, Telephony.Sms.DATE_SENT, Telephony.Sms.DATE)
    context.contentResolver.query(Telephony.Sms.Inbox.CONTENT_URI, columns, "${Telephony.Sms.DATE} >= ?", arrayOf(since.toString()), "${Telephony.Sms.DATE} DESC")?.use { cursor ->
      while (cursor.moveToNext() && out.size < limit) {
        val sender = cursor.getString(0) ?: continue
        val body = cursor.getString(1) ?: continue
        if (!MessageFilter.acceptSms(sender, body)) continue
        // The sent time matches what the receiver sees, so one SMS is never read as two.
        val sent = cursor.getLong(2)
        out.add(mapOf("source" to "sms", "sender" to sender, "body" to body.take(4000), "receivedAt" to (if (sent > 0) sent else cursor.getLong(3)).toDouble()))
      }
    }
    return out
  }

  companion object {
    private var active: WeakReference<SpendSyncModule>? = null
    /** Carries no message content. The app reads the encrypted queue itself. */
    fun notifyArrival() {
      try { active?.get()?.sendEvent("onMessage", emptyMap<String, Any>()) } catch (_: Exception) { }
    }
  }
}
