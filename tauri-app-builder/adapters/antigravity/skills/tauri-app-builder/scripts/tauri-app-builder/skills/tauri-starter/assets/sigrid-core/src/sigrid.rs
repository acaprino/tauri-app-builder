// The bridge accepts a scheme and an optional opaque CSS #rrggbb, never arbitrary JNI calls.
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

#[test]
fn accepts_only_schemes_and_opaque_hex() {
    assert_eq!(bar_style("light", Some("#fFaAbB")), Ok((true, -21829)));
    assert_eq!(bar_style("dark", None), Ok((false, -16777216)));
    assert!(bar_style("system", None).is_err());
    for bad in ["#fff", "ffffff", "#+abcde", "#11223344", "#zzzzzz"] {
        assert!(bar_style("dark", Some(bad)).is_err());
    }
}
