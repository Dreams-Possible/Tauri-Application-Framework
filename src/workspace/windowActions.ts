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

const log = Log.forModule("window");

// 最小化失败时保留当前窗口，只记录失败原因。
export async function minimizeWindow(translate: Translate) {
    try {
        await appWindow.minimize();
        log.info("已最小化窗口");
    } catch (error) {
        log.error(
            translate("workspace.window.minimizeFailed"),
            error,
        );
    }
}

// 最大化或还原失败时只记录日志，不打断正在进行的编辑。
export async function toggleMaximizeWindow(translate: Translate) {
    try {
        await appWindow.toggleMaximize();
        log.info("已切换窗口最大化状态");
    } catch (error) {
        log.error(
            translate("workspace.window.maximizeFailed"),
            error,
        );
    }
}

// 关闭或监听失败会影响退出保护，需要同时提示用户。
async function reportWindowError(
    title: string,
    error: unknown,
) {
    log.error(
        title,
        error,
    );
    try {
        await Dialog.error(`${title}\n${String(error)}`);
    } catch (dialogError) {
        log.error(
            `显示窗口错误提示失败：${title}`,
            dialogError,
        );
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
        log.info("收到窗口关闭请求，检查当前文档");
        try {
            if (!await closeFile(translate)) {
                // 取消、忙碌和失败均需保留窗口，具体原因由文件操作方记录。
                log.info("退出检查未放行，保留窗口");
                return;
            }
            // 窗口销毁后前端无法继续写入，先等待所有待写日志处理完毕。
            log.info("退出检查通过，准备销毁窗口");
            await Log.flush();
            await appWindow.destroy();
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

        // 注销回调可能异步失败，工作区已卸载时仍保留诊断记录。
        async function releaseListener() {
            if (!unlisten) {
                return;
            }
            try {
                await unlisten();
            } catch (error) {
                log.error(
                    "注销窗口关闭监听失败",
                    error,
                );
            }
        }

        // 注册结果只交给仍然挂载的工作区。
        async function subscribe() {
            try {
                unlisten = await appWindow.onCloseRequested(requestClose);
                if (!active) {
                    void releaseListener();
                    return;
                }
                // 浏览器预览不提供桌面窗口监听，不能将其记为注册成功。
                if (unlisten) {
                    log.info("已注册窗口关闭监听");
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
            void releaseListener();
        };
    }, []);
}
