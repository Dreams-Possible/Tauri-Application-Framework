// 当前窗口共用一个键盘监听器，每个组合键在同一时刻只能注册一次。
import {
    type RefObject,
    useEffect,
    useLayoutEffect,
    useRef,
} from "react";

// 每次按键时，由注册方根据当前事件和业务状态决定是否接管。
interface Binding {
    callback: () => void;
    enabled?: (event: KeyboardEvent) => boolean;
}

const bindings = new Map<
    string,
    RefObject<Binding>
>();

// 仅拦截满足条件的快捷键，输入法和已处理的事件继续交给原控件。
function handleKeyDown(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.isComposing) {
        return;
    }
    if (!event.ctrlKey || event.altKey || event.metaKey || !/^[a-z]$/i.test(event.key)) {
        return;
    }

    let key = "ctrl+";
    if (event.shiftKey) {
        key += "shift+";
    }
    key += event.key.toLowerCase();

    const binding = bindings.get(key)?.current;
    if (!binding) {
        return;
    }
    if (binding.enabled && !binding.enabled(event)) {
        return;
    }

    // 长按时继续拦截默认操作，只在首次按下时执行业务回调。
    event.preventDefault();
    if (!event.repeat) {
        binding.callback();
    }
}

// 组件挂载时占用组合键，卸载或更换组合键时释放。
export function useShortcut(
    shortcut: string,
    callback: () => void,
    enabled?: (event: KeyboardEvent) => boolean,
): void {
    if (!/^ctrl\+(shift\+)?[a-z]$/i.test(shortcut)) {
        throw new Error(`无效快捷键：${shortcut}，仅支持 Ctrl+字母 或 Ctrl+Shift+字母`);
    }
    const key = shortcut.toLowerCase();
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
            throw new Error(`快捷键重复：${shortcut}`);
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
        }

        // 最后一个快捷键释放后注销共享监听。
        return function unregisterShortcut() {
            bindings.delete(key);
            if (bindings.size === 0) {
                window.removeEventListener(
                    "keydown",
                    handleKeyDown,
                );
            }
        };
    }, [key]);
}
