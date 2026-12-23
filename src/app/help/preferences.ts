// 帮助应用独立管理欢迎页的启动偏好，设置界面通过这里的接口读写。
import { useSyncExternalStore } from "react";

import {
    Config,
    CONFIG_DIRECTORY,
} from "../../base/config";
import { Log } from "../../base/log";

import defaults from "./config.json";

const log = Log.forModule("help");
const configName = "help";
const listeners = new Set<() => void>();
let showStartupEditor = defaults.showStartupEditor;
let initialized = false;

// 只通知关心欢迎页启动偏好的视图，不改变当前打开的标签。
function publish(show: boolean) {
    showStartupEditor = show;
    for (const listener of listeners) {
        listener();
    }
}

// 初次运行、配置缺项或损坏时统一由 Config 按帮助模块的默认值处理。
export async function initializeHelp(): Promise<void> {
    try {
        const result = await Config.initialize(
            configName,
            defaults,
        );
        if (result.status === "restored") {
            log.warn(
                "帮助配置无效，已备份并恢复默认值",
                result.reason,
            );
        }
        const show = await Config.readValue(
            configName,
            "showStartupEditor",
        );
        initialized = true;
        publish(show === true);
        log.info("帮助配置初始化完成");
    } catch (error) {
        log.error(
            "读取帮助配置失败，使用默认值",
            error,
        );
        publish(defaults.showStartupEditor);
    }
}

// 启动时和设置界面读取同一个开关。
export function getShowStartupEditor(): boolean {
    return showStartupEditor;
}

// 设置窗口关闭后释放本次订阅。
function subscribe(listener: () => void) {
    listeners.add(listener);
    // 移除当前窗口的刷新回调。
    return function unsubscribe() {
        listeners.delete(listener);
    };
}

// 设置界面直接显示帮助模块维护的值。
export function useShowStartupEditor(): boolean {
    return useSyncExternalStore(
        subscribe,
        getShowStartupEditor,
    );
}

// 直接保存启动偏好，写入成功后再通知设置界面。
export async function setShowStartupEditor(show: boolean): Promise<void> {
    try {
        if (!initialized) {
            await Config.initialize(
                configName,
                defaults,
            );
            initialized = true;
        }
        await Config.writeValue(
            configName,
            "showStartupEditor",
            show,
        );
        publish(show);
        log.info(`更新启动时显示欢迎页设置：${show}`);
    } catch (error) {
        log.error(
            "保存帮助配置失败",
            error,
        );
        throw error;
    }
}

// 用户成功删除帮助配置或整个配置目录时恢复内存默认值。
export function onHelpDataRemoved(segments: readonly string[]) {
    if (segments[0] === CONFIG_DIRECTORY
        && (segments.length === 1 || segments[1] === `${configName}.json`)) {
        initialized = false;
        publish(defaults.showStartupEditor);
    }
}
