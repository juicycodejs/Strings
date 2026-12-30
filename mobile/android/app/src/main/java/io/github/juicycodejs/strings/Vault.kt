package io.github.juicycodejs.strings

import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.AtomicFile
import java.io.File
import java.io.IOException
import java.security.GeneralSecurityException
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * What someone writes, in one file that only this phone can read.
 *
 * It's locked with AES-256-GCM. The key is made inside the phone's own security
 * hardware (Android Keystore) and can't be copied out of it, not even by us.
 *
 * We don't ask for a key that only works while the phone is unlocked. Before
 * Android 15, turning off the screen lock deleted keys like that, and
 * everything they protected would have been lost with them.
 */
class Vault(path: File, private val name: String = "words") {
    private val file = AtomicFile(path)
    private val keys = KeyStore.getInstance(KEYSTORE).apply { load(null) }

    /** Null when nothing has been saved. Throws when there is something, but it can't be unlocked. */
    @Throws(GeneralSecurityException::class, IOException::class)
    fun open(): String? {
        val all = try { file.readFully() } catch (_: java.io.FileNotFoundException) { return null }
        if (all.size <= HEAD) throw IOException("cut short")
        val key = keys.getKey(name, null) as SecretKey? ?: throw GeneralSecurityException("no key")
        val cipher = Cipher.getInstance(LOCK)
        cipher.init(Cipher.DECRYPT_MODE, key, GCMParameterSpec(128, all, 1, NONCE))
        cipher.updateAAD(all, 0, 1)
        return String(cipher.doFinal(all, HEAD, all.size - HEAD), Charsets.UTF_8)
    }

    /** All of it or none of it: if the phone dies halfway, the last good copy is still there. */
    @Throws(GeneralSecurityException::class, IOException::class)
    fun save(text: String) {
        val cipher = Cipher.getInstance(LOCK)
        cipher.init(Cipher.ENCRYPT_MODE, keys.getKey(name, null) as SecretKey? ?: newKey())
        cipher.updateAAD(byteArrayOf(FORMAT))
        val locked = cipher.doFinal(text.toByteArray(Charsets.UTF_8))
        val out = file.startWrite()
        try {
            out.write(byteArrayOf(FORMAT) + cipher.iv + locked) // The Keystore picks a new random nonce every time.
            file.finishWrite(out)
        } catch (e: IOException) {
            file.failWrite(out)
            throw e
        }
    }

    /** Without the key, any copy of the file left on the phone is only noise. */
    fun erase() {
        file.delete()
        keys.deleteEntry(name)
    }

    private fun newKey(): SecretKey = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KEYSTORE).run {
        init(
            KeyGenParameterSpec.Builder(name, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                .setKeySize(256)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .build(),
        )
        generateKey()
    }

    private companion object {
        const val KEYSTORE = "AndroidKeyStore"
        const val LOCK = "AES/GCM/NoPadding"
        const val FORMAT: Byte = 1
        const val NONCE = 12
        const val HEAD = 1 + NONCE
    }
}
