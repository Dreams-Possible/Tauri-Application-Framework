// 状态栏按注册顺序显示文件和应用状态，只有带操作的条目响应点击。
import type { ReactNode } from "react";

import { Log } from "../base/log";

import { FileStatus } from "./FileStatus";
import { createViewRegistry } from "./viewStore";
import "./statusBar.css";

const log = Log.forModule("statusBar");

// 一个状态条目由程序提供显示内容，并可选择提供点击后的业务操作。
export interface StatusRegistration {
    readonly id: string;
    readonly view: ReactNode;
    readonly onClick?: () => void;
}

const entries = createViewRegistry<StatusRegistration>("状态栏条目");

// 启动时登记状态条目，条目内容由应用视图自行更新。
export const registerStatus = entries.register;

// 默认文件状态排在应用注册的业务状态之前。
registerStatus({
    id: "workspace.file",
    view: <FileStatus />,
});

// 根据条目是否提供操作选择文本或按钮，并保留统一的状态栏外观。
function renderItem(registration: StatusRegistration) {
    // 没有点击操作时保持普通文本外观，避免产生可点击的错觉。
    if (!registration.onClick) {
        return (
            <span
                key={registration.id}
                className="workspace-status-item"
            >
                {registration.view}
            </span>
        );
    }

    const onClick = registration.onClick;

    // 记录状态栏操作的来源，便于将回调异常定位到注册项。
    async function handleStatusClick() {
        log.info(`触发状态栏操作：${registration.id}`);
        try {
            await onClick();
        } catch (error) {
            log.error(
                `状态栏操作失败：${registration.id}`,
                error,
            );
            throw error;
        }
    }

    return (
        <button
            key={registration.id}
            type="button"
            className="workspace-status-item"
            onClick={handleStatusClick}
        >
            {registration.view}
        </button>
    );
}

// 状态栏固定在工作区底部，文件状态始终排在应用条目之前。
export function StatusBar() {
    return (
        <footer className="workspace-status-bar">
            {entries.list().map(renderItem)}
        </footer>
    );
}
