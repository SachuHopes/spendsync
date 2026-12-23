package expo.modules.spendsync

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import org.json.JSONObject
import java.io.File
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * Holds financial messages that arrive while the app is closed, until the app has processed them.
 * Each line is AES-256-GCM with a key that never leaves the Android Keystore. The file is kept out of backups.
 */
object SecureQueue {
  private const val ALIAS = "spendsync.queue"
  private const val LIMIT = 500
  private const val PREFS = "spendsync.sources"

  fun isOn(context: Context, source: String): Boolean = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean(source, false)
  fun setOn(context: Context, source: String, on: Boolean) {
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean(source, on).apply()
  }

  private fun file(context: Context) = File(context.noBackupFilesDir, "queue.bin")

  private fun key(): SecretKey {
    val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
    (store.getKey(ALIAS, null) as? SecretKey)?.let { return it }
    val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
    generator.init(
      KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
        .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
        .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
        .setKeySize(256)
        .build()
    )
    return generator.generateKey()
  }

  @Synchronized
  fun add(context: Context, source: String, sender: String, body: String, at: Long) {
    val json = JSONObject().put("source", source).put("sender", sender.take(200)).put("body", body.take(4000)).put("receivedAt", at)
    val cipher = Cipher.getInstance("AES/GCM/NoPadding").apply { init(Cipher.ENCRYPT_MODE, key()) }
    val sealed = cipher.iv + cipher.doFinal(json.toString().toByteArray())
    val target = file(context)
    val lines = if (target.exists()) target.readLines() else emptyList()
    write(target, lines.takeLast(LIMIT - 1) + Base64.encodeToString(sealed, Base64.NO_WRAP))
  }

  /** Reads without removing, so nothing is lost if the app stops before it has saved. */
  @Synchronized
  fun peek(context: Context): List<Map<String, Any>> {
    val target = file(context)
    if (!target.exists()) return emptyList()
    val secret = key()
    return target.readLines().mapNotNull { line ->
      try {
        val raw = Base64.decode(line, Base64.NO_WRAP)
        val cipher = Cipher.getInstance("AES/GCM/NoPadding").apply { init(Cipher.DECRYPT_MODE, secret, GCMParameterSpec(128, raw, 0, 12)) }
        val json = JSONObject(String(cipher.doFinal(raw, 12, raw.size - 12)))
        mapOf<String, Any>("id" to line.take(24), "source" to json.getString("source"), "sender" to json.getString("sender"), "body" to json.getString("body"), "receivedAt" to json.getLong("receivedAt").toDouble())
      } catch (e: Exception) {
        null
      }
    }
  }

  @Synchronized
  fun remove(context: Context, ids: List<String>) {
    val target = file(context)
    if (target.exists()) write(target, target.readLines().filter { it.take(24) !in ids })
  }

  @Synchronized
  fun clear(context: Context) {
    file(context).delete()
  }

  private fun write(target: File, lines: List<String>) {
    val temp = File(target.parentFile, target.name + ".tmp")
    temp.writeText(lines.joinToString("\n"))
    if (!temp.renameTo(target)) { target.writeText(lines.joinToString("\n")); temp.delete() }
  }
}
