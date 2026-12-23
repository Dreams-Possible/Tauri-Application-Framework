// 编辑器和前置窗口各自保存注册表和状态，只复用登记、查找与订阅机制。
import {
    type ReactNode,
    useSyncExternalStore,
} from "react";

import { Log } from "../base/log";

// 应用使用翻译键作为视图编号，并提供对应的界面内容。
export interface ViewRegistration {
    readonly id: string;
    readonly view: ReactNode;
}

// 每次创建都使用独立的注册表、快照和订阅者，注册视图不会自动打开它。
export function createViewStore<T>(
    kind: string,
    initial: T,
) {
    const log = Log.forModule("workspace");
    const views = new Map<
        string,
        ViewRegistration
    >();
    const listeners = new Set<() => void>();
    let current = initial;

    // 同一类视图的编号只能使用一次。
    function register(entry: ViewRegistration) {
        if (views.has(entry.id)) {
            const message = `${kind} ID 重复：${entry.id}`;
            log.error(message);
            throw new Error(message);
        }
        views.set(
            entry.id,
            entry,
        );
        log.info(`注册${kind}：${entry.id}`);
    }

    // 打开前检查编号，避免无效请求改变当前显示的内容。
    function requireView(id: string): ViewRegistration {
        const entry = views.get(id);
        if (!entry) {
            const message = `未注册的${kind}：${id}`;
            log.error(message);
            throw new Error(message);
        }
        return entry;
    }

    // 普通回调和 React 组件读取同一份最新状态。
    function read(): T {
        return current;
    }

    // 状态整体替换后再通知界面，避免同一次操作出现中间状态。
    function publish(next: T) {
        current = next;
        for (const listener of listeners) {
            listener();
        }
    }

    // 订阅视图状态的变化。
    function subscribe(listener: () => void) {
        listeners.add(listener);
        // 组件卸载或调用方停止订阅时释放回调。
        return function unsubscribe() {
            listeners.delete(listener);
        };
    }

    // 工作区只在相应的快照变化时刷新界面。
    function useSnapshot() {
        return useSyncExternalStore(
            subscribe,
            read,
        );
    }

    return {
        register,
        requireView,
        read,
        publish,
        subscribe,
        useSnapshot,
    };
}
