//! 让用户通过系统对话框选择要打开的文档或另存为的位置。

use std::path::PathBuf;

use tauri_plugin_dialog::FilePath;

// 取得用户选中的文件路径，取消对话框时返回空。
fn into_path(file_path: Option<FilePath>) -> Result<Option<PathBuf>, String> {
    let Some(file_path) = file_path else {
        return Ok(None);
    };
    let path = file_path.into_path().map_err(|error| error.to_string())?;
    Ok(Some(path))
}

// 让用户选择要打开的文件，文档格式由应用处理。
pub fn pick_open(app: &tauri::AppHandle) -> Result<Option<PathBuf>, String> {
    let selected = tauri_plugin_dialog::DialogExt::dialog(app)
        .file()
        .blocking_pick_file();
    into_path(selected)
}

// 另存为时使用用户选择的完整文件名，保留原样输入的扩展名。
pub fn pick_save(app: &tauri::AppHandle) -> Result<Option<PathBuf>, String> {
    let selected = tauri_plugin_dialog::DialogExt::dialog(app)
        .file()
        .set_file_name("untitled")
        .blocking_save_file();
    into_path(selected)
}
