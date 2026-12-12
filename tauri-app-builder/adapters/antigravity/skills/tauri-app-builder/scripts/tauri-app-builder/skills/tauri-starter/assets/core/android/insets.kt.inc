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
    androidx.core.view.ViewCompat.requestApplyInsets(content)
