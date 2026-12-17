// The bridge accepts a scheme and an optional opaque CSS #rrggbb, never arbitrary native calls.
// Compiles on both Android (JNI into MainActivity) and iOS (Swift @_cdecl bridge when `ios-bridge` feature is active).
fn bar_style(theme: &str, background: Option<&str>) -> Result<(bool, i32), String> {
    let light = match theme {
        "light" => true,
        "dark" => false,
        _ => return Err("unsupported bar theme".into()),
    };
    let rgb = match background {
        None if light => 0xffffff,
        None => 0,
        Some(color) => color
            .strip_prefix('#')
            .filter(|s| s.len() == 6 && s.bytes().all(|b| b.is_ascii_hexdigit()))
            .and_then(|s| u32::from_str_radix(s, 16).ok())
            .ok_or("expected #rrggbb")?,
    };
    Ok((light, (rgb | 0xff000000) as i32))
}

#[cfg(target_os = "android")]
#[tauri::command]
pub async fn set_system_bars(
    window: tauri::WebviewWindow,
    theme: String,
    background: Option<String>,
) -> Result<(), String> {
    use jni::objects::JValue;
    let (light, argb) = bar_style(&theme, background.as_deref())?;
    let (send, receive) = std::sync::mpsc::sync_channel(1);
    window
        .with_webview(move |webview| {
            webview.jni_handle().exec(move |env, activity, _| {
                let result = env
                    .call_method(
                        activity,
                        "applySigridBars",
                        "(ZI)V",
                        &[JValue::Bool(light.into()), JValue::Int(argb)],
                    )
                    .map(|_| ())
                    .map_err(|error| {
                        let _ = env.exception_clear();
                        error.to_string()
                    });
                let _ = send.send(result);
            });
        })
        .map_err(|error| error.to_string())?;
    tauri::async_runtime::spawn_blocking(move || {
        receive
            .recv_timeout(std::time::Duration::from_secs(2))
            .map_err(|error| error.to_string())?
    })
    .await
    .map_err(|error| error.to_string())?
}

#[cfg(target_os = "android")]
#[tauri::command]
pub async fn app_ready(window: tauri::WebviewWindow) -> Result<(), String> {
    let (send, receive) = std::sync::mpsc::sync_channel(1);
    window
        .with_webview(move |webview| {
            webview.jni_handle().exec(move |env, activity, _| {
                let result = env
                    .call_method(activity, "releaseSigridSplash", "()V", &[])
                    .map(|_| ())
                    .map_err(|error| {
                        let _ = env.exception_clear();
                        error.to_string()
                    });
                let _ = send.send(result);
            });
        })
        .map_err(|error| error.to_string())?;
    tauri::async_runtime::spawn_blocking(move || {
        receive
            .recv_timeout(std::time::Duration::from_secs(2))
            .map_err(|error| error.to_string())?
    })
    .await
    .map_err(|error| error.to_string())?
}

#[cfg(all(target_os = "ios", feature = "ios-bridge"))]
extern "C" {
    fn sigrid_ios_configure_webview(webview: *mut core::ffi::c_void);
    fn sigrid_ios_set_system_bars(light: bool, argb: i32);
    fn sigrid_ios_app_ready();
}

#[cfg(target_os = "ios")]
pub fn configure_ios_webview(window: &tauri::WebviewWindow) {
    #[cfg(feature = "ios-bridge")]
    {
        let _ = window.with_webview(|webview| unsafe {
            sigrid_ios_configure_webview(webview.view());
        });
    }
    #[cfg(not(feature = "ios-bridge"))]
    {
        let _ = window;
    }
}

#[cfg(target_os = "ios")]
#[tauri::command]
pub async fn set_system_bars(
    _window: tauri::WebviewWindow,
    theme: String,
    background: Option<String>,
) -> Result<(), String> {
    let (light, argb) = bar_style(&theme, background.as_deref())?;
    #[cfg(feature = "ios-bridge")]
    unsafe {
        sigrid_ios_set_system_bars(light, argb);
    }
    #[cfg(not(feature = "ios-bridge"))]
    let _ = (light, argb);
    Ok(())
}

#[cfg(target_os = "ios")]
#[tauri::command]
pub async fn app_ready(_window: tauri::WebviewWindow) -> Result<(), String> {
    #[cfg(feature = "ios-bridge")]
    unsafe {
        sigrid_ios_app_ready();
    }
    Ok(())
}

#[test]
fn accepts_only_schemes_and_opaque_hex() {
    assert_eq!(bar_style("light", Some("#fFaAbB")), Ok((true, -21829)));
    assert_eq!(bar_style("dark", None), Ok((false, -16777216)));
    assert!(bar_style("system", None).is_err());
    for bad in ["#fff", "ffffff", "#+abcde", "#11223344", "#zzzzzz"] {
        assert!(bar_style("dark", Some(bad)).is_err());
    }
}
