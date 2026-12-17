//! Desktop native baseline: disables browser accelerator keys and trims WebView2's default context
//! menu to editing commands only in release builds on Windows, and reads the host OS accent colour
//! (`#rrggbb`) so the frontend can match desktop personalization.

#[cfg(desktop)]
use tauri::WebviewWindow;

/// WebView2 context-menu item names kept in a desktop application (editing commands only).
const EDITING_MENU_ITEMS: &[&str] = &[
    "emoji",
    "undo",
    "redo",
    "cut",
    "copy",
    "paste",
    "pasteAndMatchStyle",
    "selectAll",
];

/// Returns `true` when `name` is an editing command that belongs in a native desktop text menu.
pub fn is_editing_command(name: &str) -> bool {
    EDITING_MENU_ITEMS.contains(&name)
}

/// Converts a Windows DWM `AccentColor` DWORD (`0xAABBGGRR`, little-endian ABGR) into `#rrggbb`.
pub fn abgr_to_hex(abgr: u32) -> String {
    let red = abgr & 0xff;
    let green = (abgr >> 8) & 0xff;
    let blue = (abgr >> 16) & 0xff;
    format!("#{red:02x}{green:02x}{blue:02x}")
}

/// Reads the host operating system's accent colour as `#rrggbb`, or `None` when unavailable.
pub fn system_accent() -> Option<String> {
    #[cfg(windows)]
    {
        win::read_accent().map(abgr_to_hex)
    }
    #[cfg(not(windows))]
    {
        None
    }
}

/// Installs native desktop WebView behavior on `window` (release builds only on Windows so dev
/// keeps reload and DevTools). No-op on targets whose host handles these natively.
#[cfg(desktop)]
pub fn install(window: &WebviewWindow) {
    #[cfg(windows)]
    {
        if !tauri::is_dev() {
            win::install_webview2_guard(window);
        }
    }
    #[cfg(not(windows))]
    {
        let _ = window;
    }
}

#[cfg(windows)]
mod win {
    use super::is_editing_command;
    use tauri::WebviewWindow;
    use webview2_com::{
        take_pwstr,
        Microsoft::Web::WebView2::Win32::{
            ICoreWebView2Settings3, ICoreWebView2_11, COREWEBVIEW2_CONTEXT_MENU_ITEM_KIND_SEPARATOR,
        },
        ContextMenuRequestedEventHandler,
    };
    use windows_core::{Interface, PWSTR};
    use windows_sys::Win32::System::Registry::{RegGetValueW, HKEY_CURRENT_USER, RRF_RT_REG_DWORD};

    fn wide(text: &str) -> Vec<u16> {
        text.encode_utf16().chain([0]).collect()
    }

    pub(super) fn read_accent() -> Option<u32> {
        let key = wide(r"Software\Microsoft\Windows\DWM");
        let value = wide("AccentColor");
        let mut data: u32 = 0;
        let mut size = u32::try_from(std::mem::size_of::<u32>()).ok()?;
        // SAFETY: `key` and `value` are NUL-terminated UTF-16 and outlive the call; `data` is a 4-byte buffer.
        let code = unsafe {
            RegGetValueW(
                HKEY_CURRENT_USER,
                key.as_ptr(),
                value.as_ptr(),
                RRF_RT_REG_DWORD,
                std::ptr::null_mut(),
                (&raw mut data).cast(),
                &raw mut size,
            )
        };
        (code == 0 && size == 4).then_some(data)
    }

    pub(super) fn install_webview2_guard(window: &WebviewWindow) {
        let installed = window.with_webview(|webview| unsafe {
            let Ok(core) = webview.controller().CoreWebView2() else {
                return;
            };
            if let Ok(settings) = core.Settings() {
                if let Ok(settings3) = settings.cast::<ICoreWebView2Settings3>() {
                    let _ = settings3.SetAreBrowserAcceleratorKeysEnabled(false);
                }
            }
            // ContextMenuRequested was added in ICoreWebView2_11. Older runtimes can
            // still apply the accelerator settings above and keep their default menu.
            let Ok(core) = core.cast::<ICoreWebView2_11>() else {
                log::warn!("WebView2 does not support custom context menus");
                return;
            };
            let handler = ContextMenuRequestedEventHandler::create(Box::new(|_sender, args| {
                let Some(args) = args else {
                    return Ok(());
                };
                let Ok(items) = args.MenuItems() else {
                    return Ok(());
                };
                let mut count = 0u32;
                if items.Count(&mut count).is_err() {
                    return Ok(());
                }
                let mut kept = 0u32;
                let mut pending_separator = false;
                for index in (0..count).rev() {
                    let Ok(item) = items.GetValueAtIndex(index) else {
                        continue;
                    };
                    let mut kind = Default::default();
                    let _ = item.Kind(&mut kind);
                    if kind == COREWEBVIEW2_CONTEXT_MENU_ITEM_KIND_SEPARATOR {
                        if kept == 0 || pending_separator {
                            let _ = items.RemoveValueAtIndex(index);
                        } else {
                            pending_separator = true;
                        }
                        continue;
                    }
                    let mut raw = PWSTR::null();
                    let name = if item.Name(&mut raw).is_ok() {
                        take_pwstr(raw)
                    } else {
                        String::new()
                    };
                    if is_editing_command(&name) {
                        kept += 1;
                        pending_separator = false;
                    } else {
                        let _ = items.RemoveValueAtIndex(index);
                    }
                }
                // Drop a leading separator left at index 0 after trimming items above it.
                if kept > 0 && pending_separator {
                    let _ = items.RemoveValueAtIndex(0);
                }
                if kept == 0 {
                    let _ = args.SetHandled(true);
                }
                Ok(())
            }));
            let mut token = Default::default();
            if let Err(error) = core.add_ContextMenuRequested(&handler, &mut token) {
                log::warn!("WebView2 context menu handler not installed: {error}");
            }
        });
        if let Err(error) = installed {
            log::warn!("desktop WebView2 guard not installed: {error}");
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn windows_dwm_abgr_converts_to_lowercase_hex() {
        assert_eq!(abgr_to_hex(0xffd4_7800), "#0078d4");
        assert_eq!(abgr_to_hex(0xff00_0000), "#000000");
        assert_eq!(abgr_to_hex(0xffff_ffff), "#ffffff");
    }

    #[test]
    fn context_menu_keeps_only_editing_commands() {
        for kept in ["copy", "cut", "paste", "undo", "selectAll", "emoji"] {
            assert!(is_editing_command(kept), "{kept}");
        }
        for dropped in ["reload", "back", "forward", "inspectElement", "print", "saveAs"] {
            assert!(!is_editing_command(dropped), "{dropped}");
        }
    }
}
