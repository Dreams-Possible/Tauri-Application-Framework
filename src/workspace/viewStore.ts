// 工作区各区域独立登记条目，需要切换视图的区域另外保存状态并通知订阅者。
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

// 按编号登记条目，底部菜单和状态栏只需要注册表。
export function createViewRegistry<Registration extends { readonly id: string }>(kind: string) {
    const log = Log.forModule("workspace");
    const views = new Map<
        string,
        Registration
    >();

    // 同一类条目的编号只能使用一次。
    function register(entry: Registration) {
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

    // 按注册顺序提供条目，供工作区排列入口。
    function list(): readonly Registration[] {
        return Array.from(views.values());
    }

    // 打开前检查编号，避免无效请求改变当前显示的内容。
    function requireView(id: string): Registration {
        const entry = views.get(id);
        if (!entry) {
            const message = `未注册的${kind}：${id}`;
            log.error(message);
            throw new Error(message);
        }
        return entry;
    }

    return {
        register,
        list,
        requireView,
    };
}

// 活动、编辑器和前置窗口在各自的注册表上管理独立的视图状态。
export function createViewStore<
    T,
    Registration extends { readonly id: string } = ViewRegistration,
>(
    kind: string,
    initial: T,
) {
    const registry = createViewRegistry<Registration>(kind);
    const listeners = new Set<() => void>();
    let current = initial;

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
        register: registry.register,
        list: registry.list,
        requireView: registry.requireView,
        read,
        publish,
        subscribe,
        useSnapshot,
    };
}
