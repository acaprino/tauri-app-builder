/// Shows a hidden desktop window once the first frame is painted. The page says whether it is dark,
/// because on Linux the window reports a light theme when no settings portal answers.
#[tauri::command]
async fn app_ready(window: tauri::WebviewWindow, dark: Option<bool>) -> Result<(), String> {
    #[cfg(desktop)]
    {
        if let Some(dark) = dark {
            let theme = if dark {
                tauri::Theme::Dark
            } else {
                tauri::Theme::Light
            };
            let _ = window.set_background_color(Some(ground(theme)));
        }
        let _ = window.show();
    }
    #[cfg(not(desktop))]
    let _ = (window, dark);
    Ok(())
}
