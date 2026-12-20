// 封装窗口控制操作，独立注册工作区的退出保护。
import {
    useEffect,
    useEffectEvent,
    useRef,
} from "react";

import { Log } from "../base/log";
import { Dialog } from "../framework/dialog";
import { useI18n } from "../framework/i18n";
import { appWindow } from "../platform";

import { closeFile } from "./fileActions";
import type { Translate } from "./messages";

// 最小化失败时保留当前窗口，只记录失败原因。
export async function minimizeWindow(translate: Translate) {
    try {
        await appWindow.minimize();
    } catch (error) {
        Log.error(`${translate("workspace.window.minimizeFailed")}：${String(error)}`);
    }
}

// 最大化或还原失败时只记录日志，不打断正在进行的编辑。
export async function toggleMaximizeWindow(translate: Translate) {
    try {
        await appWindow.toggleMaximize();
    } catch (error) {
        Log.error(`${translate("workspace.window.maximizeFailed")}：${String(error)}`);
    }
}

// 关闭或监听失败会影响退出保护，需要同时提示用户。
async function reportWindowError(
    title: string,
    error: unknown,
) {
    Log.error(`${title}：${String(error)}`);
    try {
        await Dialog.error(`${title}\n${String(error)}`);
    } catch (dialogError) {
        Log.error(String(dialogError));
    }
}

// 标题栏只发起系统关闭请求，和 Alt+F4 一样由工作区检查未保存的文件。
export async function closeWindow(translate: Translate) {
    try {
        await appWindow.close();
    } catch (error) {
        await reportWindowError(
            translate("workspace.window.closeFailed"),
            error,
        );
    }
}

// 退出保护随工作区挂载，即使没有自绘标题栏也能处理系统关闭请求。
export function useWindowCloseGuard(): void {
    const { translate } = useI18n();
    const exiting = useRef(false);

    // 只有工作区允许退出时才销毁窗口，避免再次发出关闭请求。
    async function exitWindow() {
        if (exiting.current) {
            return;
        }
        exiting.current = true;
        try {
            if (await closeFile(translate)) {
                await appWindow.destroy();
            }
        } catch (error) {
            await reportWindowError(
                translate("workspace.window.closeFailed"),
                error,
            );
        } finally {
            exiting.current = false;
        }
    }

    // 切换语言后继续使用同一系统监听，避免重复订阅或短暂失去退出保护。
    const handleSystemClose = useEffectEvent(exitWindow);

    // 监听随工作区存活，异步注册晚于卸载时也要释放订阅。
    useEffect(function listenForClose() {
        let active = true;
        let unlisten: (() => void) | undefined;

        // 已经卸载的工作区不再处理关闭事件。
        function requestClose() {
            if (active) {
                void handleSystemClose();
            }
        }

        // 注册结果只交给仍然挂载的工作区。
        async function subscribe() {
            try {
                unlisten = await appWindow.onCloseRequested(requestClose);
                if (!active) {
                    unlisten?.();
                }
            } catch (error) {
                if (active) {
                    await reportWindowError(
                        translate("workspace.window.listenFailed"),
                        error,
                    );
                }
            }
        }

        void subscribe();

        // 工作区卸载时注销窗口监听。
        return function stopListening() {
            active = false;
            unlisten?.();
        };
    }, []);
}
