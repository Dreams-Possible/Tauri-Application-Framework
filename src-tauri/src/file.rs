//! 新建、打开、保存和关闭文档。后端记住保存位置，前端凭文档编号操作。

use std::path::{Path, PathBuf};
use std::sync::Mutex;

// 新建文档在首次保存前只有编号，路径为 None。
static DOCUMENTS: Mutex<Vec<(u32, Option<PathBuf>)>> = Mutex::new(Vec::new());

// 为新建或打开的文档分配唯一编号，登记当前保存位置。
fn register_document(path: Option<PathBuf>) -> Result<u32, String> {
    let mut documents = DOCUMENTS.lock().map_err(|error| error.to_string())?;
    loop {
        // 随机编号已被占用时重新生成。
        let id = getrandom::u32().map_err(|error| format!("生成文档 ID 失败: {error}"))?;
        if !documents.iter().any(|(document_id, _)| *document_id == id) {
            documents.push((id, path));
            return Ok(id);
        }
    }
}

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

// 新建文档时只登记编号，首次保存时再选择位置并创建文件。
#[tauri::command]
pub fn document_create() -> Result<u32, String> {
    register_document(None)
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
        let id = register_document(Some(path))?;
        Ok(Some((id, name, document)))
    })
    .await
    .map_err(|error| error.to_string())?
}

// 保存文档并返回文件名，首次保存和另存为时由用户选择位置。
#[tauri::command]
pub async fn document_save(
    app: tauri::AppHandle,
    id: u32,
    document: Vec<u8>,
    save_as: bool,
) -> Result<Option<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        // 保存全程持锁，避免用户选择位置时其他操作关闭文档或更改保存路径。
        let mut documents = DOCUMENTS.lock().map_err(|error| error.to_string())?;
        let (_, current_path) = documents
            .iter_mut()
            .find(|(document_id, _)| *document_id == id)
            .ok_or("文档未打开或已关闭")?;
        let path = match current_path {
            Some(path) if !save_as => path.clone(),
            _ => {
                let Some(path) = crate::dialog::pick_save(&app)? else {
                    return Ok(None);
                };
                path
            }
        };

        // 写入成功后才更新保存位置，取消或失败时保留原来的路径状态。
        let name = file_name(&path)?;
        write(&path, &document)?;
        *current_path = Some(path);
        Ok(Some(name))
    })
    .await
    .map_err(|error| error.to_string())?
}

// 关闭文档时释放编号，包括尚未保存的新建文档。
#[tauri::command]
pub fn document_close(id: u32) -> Result<(), String> {
    DOCUMENTS
        .lock()
        .map_err(|error| error.to_string())?
        .retain(|(document_id, _)| *document_id != id);
    Ok(())
}
