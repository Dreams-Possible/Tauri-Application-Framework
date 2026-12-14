//! 打开、保存和关闭文档。后端记住文件位置，前端凭文档编号保存或关闭。

use std::path::{Path, PathBuf};
use std::sync::Mutex;

// 记录每份已打开文档的保存位置，供后续保存和另存为使用。
static DOCUMENTS: Mutex<Vec<(u32, PathBuf)>> = Mutex::new(Vec::new());

// 取文件名给界面显示。
fn file_name(path: &Path) -> Result<String, String> {
    path.file_name()
        .map(|name| name.to_string_lossy().into_owned())
        .ok_or_else(|| "无法获取文件名".to_string())
}

// 将文档保存到指定位置，缺少的目录会先创建。
fn write(path: &Path, document: &[u8]) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(|error| format!("无法创建父目录: {error}"))?;
    }
    std::fs::write(path, document).map_err(|error| format!("写入文件失败: {error}"))
}

// 让用户选择要打开的文档。成功时返回文档编号、文件名和文件内容，取消时返回空。
#[tauri::command]
pub async fn document_open(
    app: tauri::AppHandle,
) -> Result<Option<(u32, String, Vec<u8>)>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let Some(path) = crate::dialog::pick_open(&app)? else {
            return Ok(None);
        };
        let document = std::fs::read(&path).map_err(|error| format!("读取文件失败: {error}"))?;
        let name = file_name(&path)?;
// 给新打开的文档分配未被占用的编号，并记下它的保存位置。
        let mut documents = DOCUMENTS.lock().map_err(|error| error.to_string())?;
        loop {
// 撞到已打开文档的编号时重新抽取。
            let id = getrandom::u32().map_err(|error| format!("生成文档 ID 失败: {error}"))?;
            if !documents.iter().any(|(document_id, _)| *document_id == id) {
                documents.push((id, path));
                return Ok(Some((id, name, document)));
            }
        }
    })
    .await
    .map_err(|error| error.to_string())?
}

// 保存指定文档并返回文件名。另存为成功后记住新位置，取消时返回空。
#[tauri::command]
pub async fn document_save(
    app: tauri::AppHandle,
    id: u32,
    document: Vec<u8>,
    save_as: bool,
) -> Result<Option<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let mut documents = DOCUMENTS.lock().map_err(|error| error.to_string())?;
        let (_, current_path) = documents
            .iter_mut()
            .find(|(document_id, _)| *document_id == id)
            .ok_or("文档未打开或已关闭")?;
        let path = if save_as {
            let Some(path) = crate::dialog::pick_save(&app)? else {
                return Ok(None);
            };
            path
        } else {
            current_path.clone()
        };

        write(&path, &document)?;
        let name = file_name(&path)?;
        *current_path = path;
        Ok(Some(name))
    })
    .await
    .map_err(|error| error.to_string())?
}

// 关闭指定文档，清除它的保存位置。
#[tauri::command]
pub fn document_close(id: u32) -> Result<(), String> {
    DOCUMENTS
        .lock()
        .map_err(|error| error.to_string())?
        .retain(|(document_id, _)| *document_id != id);
    Ok(())
}
