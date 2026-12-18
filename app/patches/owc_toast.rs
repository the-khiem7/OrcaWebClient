// Orca Web Client patch for Pake 3.22.0 (applied by app/build.ps1, see app/patches/README.md).
// Windows shows a toast only for an AppUserModelID that is registered. A portable exe has no installer or Start
// menu shortcut to register it, so the app registers its own identifier for the current user at every start:
//   HKCU\Software\Classes\AppUserModelId\<identifier>   DisplayName (REG_SZ), IconUri (REG_SZ)
// and writes the icon to %LOCALAPPDATA%\<identifier>\toast-icon-<hash>.png. The file name carries a hash of the
// icon bytes, so a new icon gets a new IconUri and Windows does not keep showing a cached older icon; older
// toast-icon*.png files in that folder are removed. Per user, no admin rights, idempotent.
// Remove: delete that registry key and folder (documented in README.md).
#![cfg(windows)]

use std::ptr;
use windows_sys::Win32::Foundation::ERROR_SUCCESS;
use windows_sys::Win32::System::Registry::{
    RegCloseKey, RegCreateKeyExW, RegSetValueExW, HKEY, HKEY_CURRENT_USER, KEY_SET_VALUE,
    REG_OPTION_NON_VOLATILE, REG_SZ,
};

static TOAST_ICON: &[u8] = include_bytes!("../png/owc-toast.png");

fn wide(text: &str) -> Vec<u16> {
    text.encode_utf16().chain(std::iter::once(0)).collect()
}

// FNV-1a, 32 bit: only to tell icon versions apart in the file name.
fn icon_tag(bytes: &[u8]) -> String {
    let mut h: u32 = 0x811c_9dc5;
    for b in bytes {
        h ^= *b as u32;
        h = h.wrapping_mul(0x0100_0193);
    }
    format!("{h:08x}")
}

fn set_string(key: HKEY, name: &str, value: &str) -> bool {
    let name = wide(name);
    let value = wide(value);
    // SAFETY: both buffers are NUL-terminated UTF-16 and outlive the call; the length is in bytes.
    unsafe {
        RegSetValueExW(key, name.as_ptr(), 0, REG_SZ, value.as_ptr().cast(), (value.len() * 2) as u32)
            == ERROR_SUCCESS
    }
}

pub fn register_toast_identity(identifier: &str, display_name: &str) {
    let file_name = format!("toast-icon-{}.png", icon_tag(TOAST_ICON));
    let icon_path = std::env::var_os("LOCALAPPDATA")
        .map(|base| std::path::PathBuf::from(base).join(identifier).join(&file_name));
    if let Some(path) = &icon_path {
        if let Some(dir) = path.parent() {
            let _ = std::fs::create_dir_all(dir);
            if let Ok(entries) = std::fs::read_dir(dir) {
                for entry in entries.flatten() {
                    let name = entry.file_name().to_string_lossy().into_owned();
                    if name.starts_with("toast-icon") && name.ends_with(".png") && name != file_name {
                        let _ = std::fs::remove_file(entry.path());
                    }
                }
            }
        }
        let _ = std::fs::write(path, TOAST_ICON);
    }
    let subkey = wide(&format!(r"Software\Classes\AppUserModelId\{identifier}"));
    let mut key: HKEY = ptr::null_mut();
    // SAFETY: `subkey` is NUL-terminated; `key` receives the opened handle and is closed below.
    let status = unsafe {
        RegCreateKeyExW(
            HKEY_CURRENT_USER,
            subkey.as_ptr(),
            0,
            ptr::null(),
            REG_OPTION_NON_VOLATILE,
            KEY_SET_VALUE,
            ptr::null(),
            &mut key,
            ptr::null_mut(),
        )
    };
    if status != ERROR_SUCCESS {
        eprintln!("[OrcaWebClient] Could not register the toast identity: error {status}");
        return;
    }
    set_string(key, "DisplayName", display_name);
    if let Some(path) = &icon_path {
        set_string(key, "IconUri", &path.to_string_lossy());
    }
    // SAFETY: `key` was opened above.
    unsafe { RegCloseKey(key) };
}
