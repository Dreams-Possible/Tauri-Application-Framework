// 读写应用自己的数据文件，调用方只需提供目录名和文件名。
import { invoke } from "@tauri-apps/api/core";

// 检查应用数据文件或目录是否存在。
export function exists(segments: readonly string[]): Promise<boolean> {
    return invoke<boolean>("data_exists", { segments });
}

// 读取指定数据文件的文本内容。
export function read(segments: readonly string[]): Promise<string> {
    return invoke<string>("data_read", { segments });
}

// 用新文本覆盖指定的数据文件，缺少的目录会一起创建。
export function write(segments: readonly string[], contents: string): Promise<void> {
    return invoke<void>("data_write", { segments, contents });
}

// 在指定数据文件末尾添加文本，保留已有内容。文件和目录缺失时会一起创建。
export function append(segments: readonly string[], contents: string): Promise<void> {
    return invoke<void>("data_append", { segments, contents });
}

// 将指定的数据文件或目录改名或移到新位置。
export function rename(
    fromSegments: readonly string[],
    toSegments: readonly string[],
): Promise<void> {
    return invoke<void>("data_rename", { fromSegments, toSegments });
}
