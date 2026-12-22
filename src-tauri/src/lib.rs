//! 启动桌面应用，向界面提供应用数据和文档操作。

mod data;
mod dialog;
mod file;

// 启动桌面应用，接通系统对话框以及界面使用的数据和文档操作。
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            data::data_exists,
            data::data_list,
            data::data_delete,
            data::data_read,
            data::data_write,
            data::data_append,
            data::data_rename,
            file::document_create,
            file::document_open,
            file::document_save,
            file::document_close,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
