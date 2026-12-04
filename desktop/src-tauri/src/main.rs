// Thin desktop shell: opens the live app in a native window, so the website, the phone app and this one always stay identical.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("could not start Save, Track, & Invest");
}
