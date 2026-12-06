package com.mycolourfulgesture.hook

import android.app.Application
import android.content.Context
import android.content.SharedPreferences

object CrashGuard {
    private const val PREFS = "mcg_guard"
    private const val WINDOW_MS = 60_000L
    private const val LIMIT = 5

    private fun prefs(ctx: Context): SharedPreferences? = runCatching {
        val storageCtx = if (ctx.isDeviceProtectedStorage) {
            ctx
        } else {
            ctx.createDeviceProtectedStorageContext() ?: ctx
        }
        storageCtx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    }.getOrNull()

    fun onStart(ctx: Context): Boolean = runCatching {
        val sp = prefs(ctx) ?: return false
        if (sp.getBoolean("safe", false)) return true
        val key = "starts_" + (Application.getProcessName() ?: "main")
        val now = System.currentTimeMillis()
        val starts = (sp.getString(key, "") ?: "").split(',')
            .mapNotNull { it.toLongOrNull() }
            .filter { now - it in 0L until WINDOW_MS } + now
        val tripped = starts.size >= LIMIT
        sp.edit()
            .putString(key, if (tripped) "" else starts.joinToString(","))
            .putBoolean("safe", tripped)
            .commit()
        tripped
    }.getOrDefault(false)

    fun markStable(ctx: Context) {
        runCatching {
            val sp = prefs(ctx) ?: return
            val key = "starts_" + (Application.getProcessName() ?: "main")
            sp.edit().putString(key, "").apply()
        }
    }

    fun applyToken(ctx: Context, token: Int) {
        runCatching {
            val sp = prefs(ctx) ?: return
            if (sp.getInt("seen", 0) != token) {
                sp.edit().putInt("seen", token).putBoolean("safe", false).apply()
            }
        }
    }
}
