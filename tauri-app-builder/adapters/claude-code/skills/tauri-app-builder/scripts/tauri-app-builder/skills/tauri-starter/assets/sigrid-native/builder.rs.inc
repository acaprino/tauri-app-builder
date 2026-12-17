    let builder = builder.plugin(tauri_plugin_sigrid::init());
    #[cfg(mobile)]
    let builder = builder.plugin(tauri_plugin_haptics::init());
    let builder =
        builder.invoke_handler(tauri::generate_handler![platform_name, get_system_accent]);
