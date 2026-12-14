//! 启动桌面应用。

// 在 Windows 上双击启动发布版时，只打开应用窗口。
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

// 启动 Tauri 应用。
fn main() {
    tauri_application_framework_lib::run()
}
