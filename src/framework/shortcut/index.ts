// 所有组件共用一个键盘监听器，快捷键只在注册组件挂载期间生效。
import { useEffect, useLayoutEffect, useRef } from "react";

interface Binding {
    key: string;
    callback: () => void;
}

const bindings: Binding[] = [];

// 只拦截已注册的快捷键，同一按键事件最多执行一个操作。
function handleKeyDown(event: KeyboardEvent): void {
    if (!event.ctrlKey || event.altKey || event.metaKey || !/^[a-z]$/i.test(event.key)) {
        return;
    }

    let key = "ctrl+";
    if (event.shiftKey) {
        key += "shift+";
    }
    key += event.key.toLowerCase();

    for (let index = bindings.length - 1; index >= 0; index--) {
        const binding = bindings[index];
        if (binding.key === key) {
            event.preventDefault();
            // 长按时继续拦截默认操作，只在首次按下时执行业务回调。
            if (!event.repeat) {
                binding.callback();
            }
            return;
        }
    }
}

// 首个组件注册时开始监听，最后一个快捷键注销后停止监听。
export function useShortcut(shortcut: string, callback: () => void): void {
    // 只允许 Ctrl 或 Ctrl+Shift 搭配一个英文字母，保留普通输入和其他组合键。
    if (!/^ctrl\+(shift\+)?[a-z]$/i.test(shortcut)) {
        throw new Error(`无效快捷键：${shortcut}，仅支持 Ctrl+字母 或 Ctrl+Shift+字母`);
    }
    const key = shortcut.toLowerCase();
    const callbackRef = useRef(callback);

    // 界面更新后使用最新的回调，保留同一快捷键原有的注册顺序。
    useLayoutEffect(() => {
        callbackRef.current = callback;
    }, [callback]);

    useEffect(() => {
        function run(): void {
            callbackRef.current();
        }

        const binding = { key, callback: run };
        bindings.push(binding);
        if (bindings.length === 1) {
            window.addEventListener("keydown", handleKeyDown);
        }

        // 组件卸载或改用其他快捷键时，注销旧绑定。
        return () => {
            bindings.splice(bindings.indexOf(binding), 1);
            if (bindings.length === 0) {
                window.removeEventListener("keydown", handleKeyDown);
            }
        };
    }, [key]);
}
