  @Volatile
  private var sigridReady = false
  private var sigridSplashCover: android.view.View? = null

  // Holds the AndroidX SplashScreen (when androidx.core:core-splashscreen is on the classpath) or a
  // theme-matched launch cover until Sigrid calls app_ready, with a 3-second failsafe timeout.
  private fun installSigridSplashHold() {
    try {
      val cls = Class.forName("androidx.core.splashscreen.SplashScreen")
      val companion = cls.getField("Companion").get(null)
      val splash = companion.javaClass.getMethod("installSplashScreen", android.app.Activity::class.java).invoke(companion, this)
      val condCls = Class.forName("androidx.core.splashscreen.SplashScreen" + '$' + "KeepOnScreenCondition")
      val proxy = java.lang.reflect.Proxy.newProxyInstance(condCls.classLoader, arrayOf(condCls)) { _, _, _ -> !sigridReady }
      splash.javaClass.getMethod("setKeepOnScreenCondition", condCls).invoke(splash, proxy)
    } catch (_: Throwable) {
      val decor = window.decorView as? android.view.ViewGroup
      if (decor != null) {
        val cover = android.view.View(this).apply {
          val dark = (resources.configuration.uiMode and android.content.res.Configuration.UI_MODE_NIGHT_MASK) ==
              android.content.res.Configuration.UI_MODE_NIGHT_YES
          setBackgroundColor(if (dark) 0xFF0E1117.toInt() else 0xFFFFFFFF.toInt())
        }
        decor.addView(
          cover,
          android.view.ViewGroup.LayoutParams(
            android.view.ViewGroup.LayoutParams.MATCH_PARENT,
            android.view.ViewGroup.LayoutParams.MATCH_PARENT
          )
        )
        sigridSplashCover = cover
      }
    }
    android.os.Handler(android.os.Looper.getMainLooper()).postDelayed({ releaseSigridSplash() }, 3000L)
  }

  // Called on the WebView thread by src/sigrid.rs (app_ready). Keep the name stable across R8 builds.
  @androidx.annotation.Keep
  fun releaseSigridSplash() {
    if (sigridReady) return
    sigridReady = true
    runOnUiThread {
      val cover = sigridSplashCover ?: return@runOnUiThread
      sigridSplashCover = null
      cover.animate().alpha(0f).setDuration(160L).withEndAction {
        (cover.parent as? android.view.ViewGroup)?.removeView(cover)
      }.start()
    }
  }

  // Called on the WebView thread by src/sigrid.rs (set_system_bars). Keep the name stable across R8 builds.
  @androidx.annotation.Keep
  fun applySigridBars(light: Boolean, background: Int) {
    val content = findViewById<android.view.View>(android.R.id.content)
    content.setBackgroundColor(background)
    val bars = androidx.core.view.WindowCompat.getInsetsController(window, window.decorView)
    bars.isAppearanceLightStatusBars = light
    bars.isAppearanceLightNavigationBars = light
  }
