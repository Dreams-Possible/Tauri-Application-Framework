// 供界面最小化、最大化、还原或关闭当前桌面窗口。
import { isTauri } from "@tauri-apps/api/core";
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

// 拦截系统关闭请求，让工作区先处理未保存的文件。浏览器预览不注册桌面事件。
export async function onCloseRequested(requestClose: () => void) {
    if (!isTauri()) {
        return;
    }
    return getCurrentWindow().onCloseRequested(function handleRequest(event) {
        event.preventDefault();
        requestClose();
    });
}

// 确认退出后直接销毁窗口，避免再次触发关闭请求。
export function destroy(): Promise<void> {
    return getCurrentWindow().destroy();
}
