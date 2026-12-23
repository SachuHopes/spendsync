package expo.modules.spendsync

import android.app.Notification
import android.content.pm.ApplicationInfo
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification

/** Works only after the user turns on notification access in Android settings. */
class BankNotificationListener : NotificationListenerService() {
  override fun onNotificationPosted(sbn: StatusBarNotification) {
    if (!SecureQueue.isOn(this, "notification") || sbn.packageName == packageName) return
    val notification = sbn.notification ?: return
    if (notification.flags and (Notification.FLAG_ONGOING_EVENT or Notification.FLAG_GROUP_SUMMARY) != 0) return
    val extras = notification.extras ?: return
    val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString() ?: ""
    val text = (extras.getCharSequence(Notification.EXTRA_BIG_TEXT) ?: extras.getCharSequence(Notification.EXTRA_TEXT))?.toString() ?: ""
    val label = appLabel(sbn)
    val body = if (title.isBlank() || text.startsWith(title)) text else "$title. $text"
    if (MessageFilter.acceptNotification(sbn.packageName, label, body)) {
      SecureQueue.add(this, "notification", label, body, sbn.postTime)
      SpendSyncModule.notifyArrival()
    }
  }

  /** Android puts the app's details in the notification, so the app needs no permission to list other apps. */
  private fun appLabel(sbn: StatusBarNotification): String {
    @Suppress("DEPRECATION")
    val info = sbn.notification?.extras?.getParcelable<ApplicationInfo>("android.appInfo")
    return try {
      (info ?: packageManager.getApplicationInfo(sbn.packageName, 0)).loadLabel(packageManager).toString()
    } catch (e: Exception) {
      sbn.packageName
    }
  }
}
