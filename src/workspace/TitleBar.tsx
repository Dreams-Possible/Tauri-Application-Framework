// 提供窗口拖动区域，以及最小化、最大化或还原、关闭三个窗口操作。
import {
    Minus,
    Square,
    X,
} from "lucide-react";
import { Log } from "../base/log";
import { useI18n } from "../framework/i18n";
import { appWindow } from "../platform";

// 最小化失败时记录平台错误，同时保留当前界面。
function handleMinimizeError(error: unknown): void {
    Log.error(`最小化窗口失败：${String(error)}`);
}

// 最大化或还原失败时记录平台错误，同时保留当前界面。
function handleMaximizeError(error: unknown): void {
    Log.error(`最大化或还原窗口失败：${String(error)}`);
}

// 关闭窗口失败时记录平台错误，避免用户操作没有反馈。
function handleCloseError(error: unknown): void {
    Log.error(`关闭窗口失败：${String(error)}`);
}

// 显示自绘标题栏，并通过平台层操作当前桌面窗口。
export function TitleBar() {
    const { translate } = useI18n();

    // 将当前桌面窗口最小化。
    function minimizeWindow(): void {
        appWindow.minimize().catch(handleMinimizeError);
    }

    // 在窗口最大化和还原状态之间切换。
    function toggleMaximizeWindow(): void {
        appWindow.toggleMaximize().catch(handleMaximizeError);
    }

    // 请求关闭当前桌面窗口。
    function closeWindow(): void {
        appWindow.close().catch(handleCloseError);
    }

    return (
        <header
            className="workspace-title-bar"
            data-tauri-drag-region={true}
        >
            <div
                className="workspace-title-drag"
                data-tauri-drag-region={true}
            />
            <div className="workspace-window-controls">
                <button
                    type="button"
                    className="workspace-window-control"
                    aria-label={translate("workspace.minimize")}
                    title={translate("workspace.minimize")}
                    onClick={minimizeWindow}
                >
                    <Minus
                        size={16}
                        strokeWidth={1}
                        aria-hidden={true}
                    />
                </button>
                <button
                    type="button"
                    className="workspace-window-control"
                    aria-label={translate("workspace.maximize")}
                    title={translate("workspace.maximize")}
                    onClick={toggleMaximizeWindow}
                >
                    <Square
                        size={16}
                        strokeWidth={1}
                        aria-hidden={true}
                    />
                </button>
                <button
                    type="button"
                    className="workspace-window-control workspace-window-close"
                    aria-label={translate("workspace.closeWindow")}
                    title={translate("workspace.closeWindow")}
                    onClick={closeWindow}
                >
                    <X
                        size={16}
                        strokeWidth={1}
                        aria-hidden={true}
                    />
                </button>
            </div>
        </header>
    );
}
