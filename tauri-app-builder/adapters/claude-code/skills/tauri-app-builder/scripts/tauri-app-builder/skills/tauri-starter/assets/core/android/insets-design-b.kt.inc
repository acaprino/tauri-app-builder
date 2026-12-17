    // Design B (edge-to-edge under transparent system bars): native pays IME smoothly and injects
    // current safe-area CSS custom properties (--safe-top|right|bottom|left) on every dispatch.
    @Suppress("DEPRECATION")
    window.setSoftInputMode(android.view.WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE)
    val content = findViewById<android.view.View>(android.R.id.content)
    val barsType = androidx.core.view.WindowInsetsCompat.Type.systemBars() or
        androidx.core.view.WindowInsetsCompat.Type.displayCutout()
    val imeType = androidx.core.view.WindowInsetsCompat.Type.ime()
    val paid = barsType or imeType
    fun findWebView(node: android.view.View): android.webkit.WebView? {
      if (node is android.webkit.WebView) return node
      if (node is android.view.ViewGroup) {
        for (i in 0 until node.childCount) {
          findWebView(node.getChildAt(i))?.let { return it }
        }
      }
      return null
    }
    var lastCss = ""
    fun syncCss(webView: android.webkit.WebView, tries: Int = 40) {
      if (lastCss.isNotEmpty()) webView.evaluateJavascript(lastCss, null)
      if (webView.progress < 100 && tries > 0) {
        webView.postDelayed({ syncCss(webView, tries - 1) }, 50L)
      }
    }
    fun applyDesignB(
      insets: androidx.core.view.WindowInsetsCompat,
      dedupe: Boolean
    ): androidx.core.view.WindowInsetsCompat {
      val bars = insets.getInsets(barsType)
      val ime = insets.getInsets(imeType)
      val density = resources.displayMetrics.density.coerceAtLeast(1f)
      val topDp = kotlin.math.ceil(bars.top / density).toInt()
      val rightDp = kotlin.math.ceil(bars.right / density).toInt()
      val bottomDp = kotlin.math.ceil((bars.bottom - ime.bottom).coerceAtLeast(0) / density).toInt()
      val leftDp = kotlin.math.ceil(bars.left / density).toInt()
      content.setPadding(0, 0, 0, ime.bottom)
      val js = "document.documentElement.style.setProperty('--safe-top','${topDp}px');" +
          "document.documentElement.style.setProperty('--safe-right','${rightDp}px');" +
          "document.documentElement.style.setProperty('--safe-bottom','${bottomDp}px');" +
          "document.documentElement.style.setProperty('--safe-left','${leftDp}px');"
      if (!dedupe || js != lastCss) {
        lastCss = js
        findWebView(content)?.let { if (dedupe) it.evaluateJavascript(js, null) else syncCss(it) }
      }
      return androidx.core.view.WindowInsetsCompat.Builder(insets)
          .setInsets(paid, androidx.core.graphics.Insets.NONE)
          .build()
    }
    androidx.core.view.ViewCompat.setOnApplyWindowInsetsListener(content) { _, insets ->
      applyDesignB(insets, dedupe = false)
    }
    androidx.core.view.ViewCompat.setWindowInsetsAnimationCallback(
      content,
      object : androidx.core.view.WindowInsetsAnimationCompat.Callback(
        androidx.core.view.WindowInsetsAnimationCompat.Callback.DISPATCH_MODE_CONTINUE_ON_SUBTREE
      ) {
        override fun onProgress(
          insets: androidx.core.view.WindowInsetsCompat,
          runningAnimations: MutableList<androidx.core.view.WindowInsetsAnimationCompat>
        ): androidx.core.view.WindowInsetsCompat = applyDesignB(insets, dedupe = true)
      }
    )
    val tuneWebView = object : android.view.ViewTreeObserver.OnGlobalLayoutListener {
      override fun onGlobalLayout() {
        val webView = findWebView(content) ?: return
        content.viewTreeObserver.removeOnGlobalLayoutListener(this)
        webView.overScrollMode = android.view.View.OVER_SCROLL_NEVER
        webView.isVerticalFadingEdgeEnabled = false
        webView.isHorizontalFadingEdgeEnabled = false
        webView.setOnLongClickListener { view ->
          val hit = (view as? android.webkit.WebView)?.hitTestResult?.type
          hit != android.webkit.WebView.HitTestResult.EDIT_TEXT_TYPE
        }
        syncCss(webView)
      }
    }
    content.viewTreeObserver.addOnGlobalLayoutListener(tuneWebView)
    androidx.core.view.ViewCompat.requestApplyInsets(content)
