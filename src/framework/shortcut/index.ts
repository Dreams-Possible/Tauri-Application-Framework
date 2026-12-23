// 当前窗口共用一个键盘监听器，每个组合键在同一时刻只能注册一次。
import {
    type RefObject,
    useEffect,
    useLayoutEffect,
    useRef,
} from "react";

import { Log } from "../../base/log";

const log = Log.forModule("shortcut");

// 每次按键时，由注册方根据当前事件和业务状态决定是否接管。
interface Binding {
    callback: () => void;
    enabled?: (event: KeyboardEvent) => boolean;
}

const bindings = new Map<
    string,
    RefObject<Binding>
>();

// 注册和按键分发共用同一范围。字母必须配合 Ctrl，F1 至 F12 可以单独使用。
function isSupportedShortcut(key: string): boolean {
    if (/^ctrl\+(shift\+)?[a-z]$/.test(key)) {
        return true;
    }
    return /^(ctrl\+)?(shift\+)?f([1-9]|1[0-2])$/.test(key);
}

// 支持的组合键默认拦截，只有注册方的生效条件返回 false 时才保留原生行为。
function handleKeyDown(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.isComposing) {
        return;
    }
    // 保留 Alt+F4 等系统组合键。
    if (event.altKey || event.metaKey) {
        return;
    }

    let key = "";
    if (event.ctrlKey) {
        key += "ctrl+";
    }
    if (event.shiftKey) {
        key += "shift+";
    }
    key += event.key.toLowerCase();
    if (!isSupportedShortcut(key)) {
        return;
    }

    const binding = bindings.get(key)?.current;
    if (!binding) {
        event.preventDefault();
        return;
    }
    try {
        if (binding.enabled && !binding.enabled(event)) {
            return;
        }
    } catch (error) {
        log.error(
            `检查快捷键生效条件失败：${key}`,
            error,
        );
        throw error;
    }

    // 长按时仍需拦截默认操作，只在首次触发时记录并执行业务回调。
    event.preventDefault();
    if (event.repeat) {
        return;
    }
    log.info(`触发快捷键：${key}`);

    // 同步异常和异步拒绝都保留原始错误，交给上层继续处理。
    function reportFailure(error: unknown): never {
        log.error(
            `执行快捷键失败：${key}`,
            error,
        );
        throw error;
    }

    try {
        void Promise.resolve(binding.callback()).catch(reportFailure);
    } catch (error) {
        reportFailure(error);
    }
}

// 组件挂载时占用组合键，卸载或更换组合键时释放。
export function useShortcut(
    shortcut: string,
    callback: () => void,
    enabled?: (event: KeyboardEvent) => boolean,
): void {
    const key = shortcut.toLowerCase();
    if (!isSupportedShortcut(key)) {
        const message = `无效快捷键：${shortcut}，仅支持 Ctrl+字母、Ctrl+Shift+字母，以及 F1 至 F12 和它们的 Ctrl、Shift 组合`;
        log.error(message);
        throw new Error(message);
    }
    const binding = useRef<Binding>({
        callback,
        enabled,
    });

    // 更新判断条件和回调时保持原绑定，避免重复注册。
    useLayoutEffect(function updateBinding() {
        binding.current = {
            callback,
            enabled,
        };
    }, [
        callback,
        enabled,
    ]);

    // 即使当前不可用，组合键仍属于注册它的组件。
    useEffect(function registerShortcut() {
        if (bindings.has(key)) {
            const message = `快捷键重复：${shortcut}`;
            log.error(message);
            throw new Error(message);
        }
        bindings.set(
            key,
            binding,
        );
        if (bindings.size === 1) {
            window.addEventListener(
                "keydown",
                handleKeyDown,
            );
            log.info("已启动键盘监听");
        }
        log.info(`注册快捷键：${key}`);

        // 最后一个快捷键释放后注销共享监听。
        return function unregisterShortcut() {
            bindings.delete(key);
            log.info(`注销快捷键：${key}`);
            if (bindings.size === 0) {
                window.removeEventListener(
                    "keydown",
                    handleKeyDown,
                );
                log.info("已释放键盘监听");
            }
        };
    }, [key]);
}
