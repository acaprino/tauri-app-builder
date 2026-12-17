/// Shows a hidden desktop window once the first frame is painted.
#[tauri::command]
async fn app_ready(window: tauri::WebviewWindow) -> Result<(), String> {
    #[cfg(desktop)]
    {
        let _ = window.show();
        Ok(())
    }
    #[cfg(not(desktop))]
    {
        let _ = window;
        Ok(())
    }
}
