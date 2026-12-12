use tauri::{Manager, Url};

#[cfg(windows)]
mod recovery;{{NATIVE_MODULE}}

#[tauri::command]
fn platform_name() -> &'static str {
    log::info!("platform_name requested");
    std::env::consts::OS
}

// Navigation never launches another program. Explicit user actions go through
// the scoped opener command, including on mobile.
fn allows_navigation(url: &Url, dev: Option<&Url>) -> bool {
    if !url.username().is_empty() || url.password().is_some() {
        return false;
    }
    if let Some(origin) = dev {
        return origin.scheme() == url.scheme()
            && origin.host_str() == url.host_str()
            && origin.port_or_known_default() == url.port_or_known_default();
    }
    // Defaults in tauri.conf.json (useHttpsScheme is off).
    let (scheme, host) = if cfg!(any(windows, target_os = "android")) {
        ("http", "tauri.localhost")
    } else {
        ("tauri", "localhost")
    };
    url.scheme() == scheme && url.host_str() == Some(host) && url.port().is_none()
}

fn navigation_guard<R: tauri::Runtime>() -> tauri::plugin::TauriPlugin<R> {
    tauri::plugin::Builder::new("navigation-guard")
        .on_navigation(|webview, url| {
            let dev = if tauri::is_dev() {
                webview.app_handle().config().build.dev_url.as_ref()
            } else {
                None
            };
            allows_navigation(url, dev)
        })
        .build()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();

    // Desktop only: a second launch focuses the first window, and the window keeps its size and place.
    #[cfg(desktop)]
    let builder = builder
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.show();
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }))
        .plugin(tauri_plugin_window_state::Builder::default().build());

{{NATIVE_SETUP}}
    builder
        .setup(|app| {
            #[cfg(windows)]
            if let Some(window) = app.get_webview_window("main") {
                recovery::install(&window);
            }
            #[cfg(not(windows))]
            let _ = app;
            Ok(())
        })
        .plugin(
            tauri_plugin_log::Builder::default()
                .level(log::LevelFilter::Info)
                .build(),
        )
        .plugin(tauri_plugin_opener::init())
        .plugin(navigation_guard())
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn packaged_navigation_is_local_only() {
        let home = if cfg!(any(windows, target_os = "android")) {
            "http://tauri.localhost"
        } else {
            "tauri://localhost"
        };
        let allowed = |url: &str| allows_navigation(&Url::parse(url).unwrap(), None);
        assert!(allowed(&format!("{home}/settings?tab=about#version")));
        assert!(!allowed(&format!("{home}:1420/")));
        assert!(!allowed(&format!("{home}.example/")));
        assert!(!allowed("https://tauri.app/"));
        assert!(!allowed("http://localhost:1420"));
        assert!(!allowed("file:///tmp/index.html"));
    }

    #[test]
    fn dev_navigation_keeps_scheme_host_and_port() {
        let dev = Url::parse("http://localhost:1420").unwrap();
        let allowed = |url: &str| allows_navigation(&Url::parse(url).unwrap(), Some(&dev));
        assert!(allowed("http://localhost:1420/nested"));
        assert!(!allowed("https://localhost:1420/"));
        assert!(!allowed("http://localhost:1421/"));
        assert!(!allowed("http://user@localhost:1420/"));
        assert!(!allowed("http://localhost.example:1420/"));
    }
}
