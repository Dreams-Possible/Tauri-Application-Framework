// 供界面最小化、最大化、还原或关闭当前桌面窗口。
import { getCurrentWindow } from "@tauri-apps/api/window";

// 最小化当前窗口。
export function minimize(): Promise<void> {
    return getCurrentWindow().minimize();
}

// 将当前窗口最大化，已经最大化时则还原。
export function toggleMaximize(): Promise<void> {
    return getCurrentWindow().toggleMaximize();
}

// 关闭当前窗口。
export function close(): Promise<void> {
    return getCurrentWindow().close();
}
