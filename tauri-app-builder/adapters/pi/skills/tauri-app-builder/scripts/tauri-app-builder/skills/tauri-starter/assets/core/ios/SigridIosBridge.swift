// Native iOS WKWebView & system-bars bridge for Sigrid + Tauri 2.
// Installed into gen/apple/Sources/<app>/ by `node src-tauri/ios/install-ios.mjs`.
// Note: Safari's keyboard accessory bar (< > Done) is disabled natively via `disableInputAccessoryView: true` in tauri.conf.json.
import UIKit
import WebKit

private var sigridLaunchCover: UIView?
private var sigridIosReady = false
private weak var sigridWebView: WKWebView?

private func colorFromArgb(_ argb: Int32) -> UIColor {
  let u = UInt32(bitPattern: argb)
  let r = CGFloat((u >> 16) & 0xff) / 255.0
  let g = CGFloat((u >> 8) & 0xff) / 255.0
  let b = CGFloat(u & 0xff) / 255.0
  return UIColor(red: r, green: g, blue: b, alpha: 1.0)
}

@_cdecl("sigrid_ios_configure_webview")
public func sigrid_ios_configure_webview(_ rawWebView: UnsafeMutableRawPointer?) {
  guard let rawWebView else { return }
  let webView = Unmanaged<WKWebView>.fromOpaque(rawWebView).takeUnretainedValue()
  DispatchQueue.main.async {
    sigridWebView = webView
    // Prevent full-document rubber-banding and browser edge-swipe fighting Sigrid's NavPages swipe.
    webView.scrollView.bounces = false
    webView.scrollView.alwaysBounceVertical = false
    webView.scrollView.alwaysBounceHorizontal = false
    webView.allowsBackForwardNavigationGestures = false
    webView.isOpaque = false
    let ground = UIColor.systemBackground
    webView.backgroundColor = ground
    webView.scrollView.backgroundColor = ground

    // Hold a launch cover matching the system background until Sigrid signals app_ready (3s failsafe).
    if !sigridIosReady, sigridLaunchCover == nil, let host = webView.window ?? webView.superview {
      let cover = UIView(frame: host.bounds)
      cover.autoresizingMask = [.flexibleWidth, .flexibleHeight]
      cover.backgroundColor = ground
      host.addSubview(cover)
      sigridLaunchCover = cover
      DispatchQueue.main.asyncAfter(deadline: .now() + 3.0) {
        sigrid_ios_app_ready()
      }
    }
  }
}

@_cdecl("sigrid_ios_set_system_bars")
public func sigrid_ios_set_system_bars(_ light: Bool, _ argb: Int32) {
  let color = colorFromArgb(argb)
  DispatchQueue.main.async {
    if let webView = sigridWebView {
      webView.backgroundColor = color
      webView.scrollView.backgroundColor = color
      if let window = webView.window {
        window.backgroundColor = color
        window.overrideUserInterfaceStyle = light ? .light : .dark
      }
    }
    if let cover = sigridLaunchCover {
      cover.backgroundColor = color
    }
  }
}

@_cdecl("sigrid_ios_app_ready")
public func sigrid_ios_app_ready() {
  DispatchQueue.main.async {
    if sigridIosReady { return }
    sigridIosReady = true
    guard let cover = sigridLaunchCover else { return }
    sigridLaunchCover = nil
    UIView.animate(withDuration: 0.18, animations: {
      cover.alpha = 0.0
    }, completion: { _ in
      cover.removeFromSuperview()
    })
  }
}
