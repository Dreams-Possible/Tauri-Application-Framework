//! 让前端读写应用数据目录里的配置、日志等文件。

use std::fs::{self, OpenOptions};
use std::io::Write;
use std::path::{Component, Path, PathBuf};

// 只列出指定目录直接包含的文件和文件夹，不进入子目录。
fn list_directory(directory: &Path) -> Result<Vec<(String, &'static str)>, String> {
    let children = fs::read_dir(directory).map_err(|error| format!("读取目录失败: {error}"))?;
    let mut entries = Vec::new();
    for child in children {
        let child = child.map_err(|error| format!("读取目录条目失败: {error}"))?;
        let file_type = child
            .file_type()
            .map_err(|error| format!("读取条目类型失败: {error}"))?;
        let kind = if file_type.is_dir() {
            "directory"
        } else if file_type.is_file() {
            "file"
        } else {
            continue;
        };
        let name = child.file_name().to_string_lossy().into_owned();
        entries.push((name, kind));
    }

    Ok(entries)
}

// 根据前端提供的目录名和文件名，查找它们在应用数据目录里的位置。
fn resolve(app: &tauri::AppHandle, segments: &[String]) -> Result<PathBuf, String> {
    let mut resolved = tauri::Manager::path(app)
        .app_data_dir()
        .map_err(|error| format!("无法获取应用数据目录: {error}"))?;

    if segments.is_empty() {
        return Err("应用数据路径不能为空".to_string());
    }

    // 每一项只填写一级目录名或文件名，拒绝绝对路径和上级目录。
    for segment in segments {
        let mut components = Path::new(segment).components();
        match (components.next(), components.next()) {
            (Some(Component::Normal(part)), None) => resolved.push(part),
            _ => return Err(format!("无效的应用数据路径段: {segment}")),
        }
    }
    Ok(resolved)
}

// 检查应用数据目录内的文件或目录是否存在。
#[tauri::command]
pub fn data_exists(app: tauri::AppHandle, segments: Vec<String>) -> Result<bool, String> {
    // 区分路径不存在与访问失败，避免上层在无法读取原配置时尝试创建默认配置。
    resolve(&app, &segments)?
        .try_exists()
        .map_err(|error| format!("检查应用数据路径失败: {error}"))
}

// 列出指定目录直接包含的文件和文件夹，空路径表示应用数据根目录。
#[tauri::command]
pub fn data_list(
    app: tauri::AppHandle,
    segments: Vec<String>,
) -> Result<Vec<(String, &'static str)>, String> {
    let directory = if segments.is_empty() {
        tauri::Manager::path(&app)
            .app_data_dir()
            .map_err(|error| format!("无法获取应用数据目录: {error}"))?
    } else {
        resolve(&app, &segments)?
    };
    // 未创建过的目录显示为空，权限或设备异常则交给调用方处理。
    if !directory
        .try_exists()
        .map_err(|error| format!("检查应用数据目录失败: {error}"))?
    {
        return Ok(Vec::new());
    }

    list_directory(&directory)
}

// 删除应用数据目录内指定的文件或文件夹，空路径仍由路径解析拒绝。
#[tauri::command]
pub fn data_delete(app: tauri::AppHandle, segments: Vec<String>) -> Result<(), String> {
    let path = resolve(&app, &segments)?;
    let metadata =
        fs::symlink_metadata(&path).map_err(|error| format!("读取删除目标信息失败: {error}"))?;

    if metadata.file_type().is_dir() {
        fs::remove_dir_all(path).map_err(|error| format!("删除文件夹失败: {error}"))
    } else {
        fs::remove_file(path).map_err(|error| format!("删除文件失败: {error}"))
    }
}

// 读取应用数据目录里指定文件的文本内容。
#[tauri::command]
pub fn data_read(app: tauri::AppHandle, segments: Vec<String>) -> Result<String, String> {
    let path = resolve(&app, &segments)?;
    fs::read_to_string(path).map_err(|error| format!("读取文件失败: {error}"))
}

// 用新内容覆盖指定的数据文件，缺少的目录会一起创建。
#[tauri::command]
pub fn data_write(
    app: tauri::AppHandle,
    segments: Vec<String>,
    contents: String,
) -> Result<(), String> {
    let path = resolve(&app, &segments)?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|error| format!("无法创建父目录: {error}"))?;
    }
    fs::write(path, contents).map_err(|error| format!("写入文件失败: {error}"))
}

// 把新内容加到指定数据文件的末尾，保留已有内容，缺少的文件和目录会一起创建。
#[tauri::command]
pub fn data_append(
    app: tauri::AppHandle,
    segments: Vec<String>,
    contents: String,
) -> Result<(), String> {
    let path = resolve(&app, &segments)?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|error| format!("无法创建父目录: {error}"))?;
    }
    let mut file = OpenOptions::new()
        .create(true)
        .append(true)
        .open(path)
        .map_err(|error| format!("打开追加文件失败: {error}"))?;
    file.write_all(contents.as_bytes())
        .map_err(|error| format!("追加文件失败: {error}"))
}

// 将应用数据文件或目录改名或移到新位置，缺少的目标目录会一起创建。
#[tauri::command]
pub fn data_rename(
    app: tauri::AppHandle,
    from_segments: Vec<String>,
    to_segments: Vec<String>,
) -> Result<(), String> {
    let from = resolve(&app, &from_segments)?;
    let to = resolve(&app, &to_segments)?;
    if let Some(parent) = to.parent() {
        fs::create_dir_all(parent).map_err(|error| format!("无法创建父目录: {error}"))?;
    }
    fs::rename(from, to).map_err(|error| format!("重命名文件失败: {error}"))
}
