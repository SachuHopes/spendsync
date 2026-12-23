package expo.modules.spendsync

/**
 * First gate, before anything is queued or handed to JavaScript.
 * One-time codes and personal messages stop here. The full parser runs later in TypeScript.
 */
object MessageFilter {
  private const val MAX = 4000
  private val money = Regex("""(?:\b(?:AED|INR|USD|EUR|GBP|SAR|QAR|KWD|BHD|OMR|PKR|Dhs?|Rs)\b\.?|[₹$€£])\s*\d|\d\s*(?:AED|INR|USD|EUR|GBP|SAR|Dhs?)\b|\b(?:debited|credited)\s+(?:by|with|for)\s+\d""", RegexOption.IGNORE_CASE)
  private val action = Regex("""\b(debited|credited|deducted|spent|purchase|withdrawn|payment|paid|received|refund(?:ed)?|transfer(?:red)?|statement|due|salary|instal?ment|charged|sent)\b""", RegexOption.IGNORE_CASE)
  private val codeBefore = Regex("""\b(otp|passcode|password|verification code|security code)\b.{0,80}\bis:?\s*\d{4,8}\b""", RegexOption.IGNORE_CASE)
  private val codeAfter = Regex("""\b\d{4,8}\b[^.\n]{0,30}\b(is|as)\b[^.\n]{0,40}\b(otp|passcode|password|verification code|security code|one.?time)\b""", RegexOption.IGNORE_CASE)
  private val codeNear = Regex("""\b(otp|passcode|verification code|security code)\b\s*[:#-]?\s*\d{4,8}\b""", RegexOption.IGNORE_CASE)
  private val phone = Regex("""^\+?\d[\d\s-]{6,}$""")
  private val banks = Regex("""nbd|adcb|\bfab\b|abu dhabi|\bdib\b|dubai|mashreq|\bcbd\b|rak ?bank|\badib\b|\bliv\b|\bwio\b|hsbc|islamic|careem|tabby|tamara|hdfc|icici|\bsbi\b|yono|axis|kotak|idfc|yes bank|\bpnb\b|baroda|paytm|\bbank\b|citi|chartered|payit|google wallet|google pay|phonepe""", RegexOption.IGNORE_CASE)
  private val chat = Regex("""whatsapp|telegram|messenger|signal|instagram|messaging|\.mms|android\.mms|gmail|outlook""", RegexOption.IGNORE_CASE)

  fun isOneTimeCode(body: String): Boolean = body.take(MAX).let { codeBefore.containsMatchIn(it) || codeAfter.containsMatchIn(it) || codeNear.containsMatchIn(it) }

  /** Bank SMS come from names or short codes, not from ordinary phone numbers. */
  fun acceptSms(sender: String, body: String): Boolean {
    val text = body.take(MAX)
    if (phone.matches(sender.trim()) && sender.count { it.isDigit() } > 7) return false
    return !isOneTimeCode(text) && money.containsMatchIn(text) && action.containsMatchIn(text)
  }

  /** `label` is the app's name and `pkg` its package. Chat, SMS and mail apps are always refused. */
  fun acceptNotification(pkg: String, label: String, body: String): Boolean {
    if (chat.containsMatchIn(pkg) || !banks.containsMatchIn("$label ${pkg.replace('.', ' ')}")) return false
    val text = body.take(MAX)
    return !isOneTimeCode(text) && money.containsMatchIn(text)
  }
}
