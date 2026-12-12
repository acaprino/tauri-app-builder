  // Called on the WebView thread by src/sigrid.rs. Keep the name stable across R8 builds.
  @androidx.annotation.Keep
  fun applySigridBars(light: Boolean, background: Int) {
    val content = findViewById<android.view.View>(android.R.id.content)
    content.setBackgroundColor(background)
    val bars = androidx.core.view.WindowCompat.getInsetsController(window, window.decorView)
    bars.isAppearanceLightStatusBars = light
    bars.isAppearanceLightNavigationBars = light
  }
