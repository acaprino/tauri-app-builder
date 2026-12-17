    #[cfg(mobile)]
    let builder = builder.plugin(tauri_plugin_haptics::init());
    #[cfg(target_os = "ios")]
    let builder = builder.plugin(
        tauri::plugin::Builder::new("sigrid-ios")
            .setup(|app, _| {
                if let Some(window) = app.get_webview_window("main") {
                    sigrid::configure_ios_webview(&window);
                }
                Ok(())
            })
            .build(),
    );
    #[cfg(mobile)]
    let builder = builder.invoke_handler(tauri::generate_handler![
        platform_name,
        get_system_accent,
        sigrid::app_ready,
        sigrid::set_system_bars
    ]);
    #[cfg(not(mobile))]
    let builder = builder.invoke_handler(tauri::generate_handler![
        platform_name,
        get_system_accent,
        app_ready
    ]);
