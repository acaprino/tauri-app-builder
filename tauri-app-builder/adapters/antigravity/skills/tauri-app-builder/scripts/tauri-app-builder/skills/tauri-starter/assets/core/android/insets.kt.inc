    // One owner for overlapping bars, cutout and IME. Dispatch the unpaid types to Wry.
    @Suppress("DEPRECATION")
    window.setSoftInputMode(android.view.WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE)
    val content = findViewById<android.view.View>(android.R.id.content)
    val paid = androidx.core.view.WindowInsetsCompat.Type.systemBars() or
        androidx.core.view.WindowInsetsCompat.Type.displayCutout() or
        androidx.core.view.WindowInsetsCompat.Type.ime()
    androidx.core.view.ViewCompat.setOnApplyWindowInsetsListener(content) { view, insets ->
      val room = insets.getInsets(paid)
      view.setPadding(room.left, room.top, room.right, room.bottom)
      androidx.core.view.WindowInsetsCompat.Builder(insets)
          .setInsets(paid, androidx.core.graphics.Insets.NONE)
          .build()
    }
    // Smooth frame-by-frame IME keyboard animation instead of abrupt layout jumps.
    androidx.core.view.ViewCompat.setWindowInsetsAnimationCallback(
      content,
      object : androidx.core.view.WindowInsetsAnimationCompat.Callback(
        androidx.core.view.WindowInsetsAnimationCompat.Callback.DISPATCH_MODE_CONTINUE_ON_SUBTREE
      ) {
        override fun onProgress(
          insets: androidx.core.view.WindowInsetsCompat,
          runningAnimations: MutableList<androidx.core.view.WindowInsetsAnimationCompat>
        ): androidx.core.view.WindowInsetsCompat {
          val room = insets.getInsets(paid)
          content.setPadding(room.left, room.top, room.right, room.bottom)
          return androidx.core.view.WindowInsetsCompat.Builder(insets)
              .setInsets(paid, androidx.core.graphics.Insets.NONE)
              .build()
        }
      }
    )
    // Native WebView tuning: lock overscroll stretch/glow and suppress browser long-press menus outside inputs.
    val tuneWebView = object : android.view.ViewTreeObserver.OnGlobalLayoutListener {
      private fun findWebView(node: android.view.View): android.webkit.WebView? {
        if (node is android.webkit.WebView) return node
        if (node is android.view.ViewGroup) {
          for (i in 0 until node.childCount) {
            findWebView(node.getChildAt(i))?.let { return it }
          }
        }
        return null
      }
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
      }
    }
    content.viewTreeObserver.addOnGlobalLayoutListener(tuneWebView)
    androidx.core.view.ViewCompat.requestApplyInsets(content)
