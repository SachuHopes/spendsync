package expo.modules.spendsync

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.provider.Telephony

class SmsReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action != Telephony.Sms.Intents.SMS_RECEIVED_ACTION || !SecureQueue.isOn(context, "sms")) return
    val parts = Telephony.Sms.Intents.getMessagesFromIntent(intent) ?: return
    // A long SMS arrives in several parts from the same sender.
    parts.filterNotNull().groupBy { it.displayOriginatingAddress ?: "" }.forEach { (sender, list) ->
      val body = list.joinToString("") { it.displayMessageBody ?: "" }
      if (MessageFilter.acceptSms(sender, body)) {
        SecureQueue.add(context, "sms", sender, body, list.first().timestampMillis)
        SpendSyncModule.notifyArrival()
      }
    }
  }
}
