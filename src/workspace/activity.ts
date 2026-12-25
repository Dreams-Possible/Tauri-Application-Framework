// 活动栏统一登记顶部活动和底部菜单，只有顶部活动决定侧边栏的内容与显隐。
import type {
    ReactElement,
    ReactNode,
} from "react";

import { Log } from "../base/log";

import {
    createViewRegistry,
    createViewStore,
} from "./viewStore";

const log = Log.forModule("activity");

// 每个活动在注册时同时提供入口图标和对应的侧边栏内容。
export interface ActivityRegistration {
    readonly id: string;
    readonly icon: ReactNode;
    readonly sidebar: ReactElement;
}

// 底部菜单项以编号查找当前语言的文字，点击后执行应用提供的操作。
export interface BottomActivityMenuItem {
    readonly id: string;
    readonly onClick: () => void | Promise<void>;
}

// 底部入口提供图标和菜单项，展开菜单不改变当前活动。
export interface BottomActivityRegistration {
    readonly id: string;
    readonly icon: ReactNode;
    readonly items: readonly BottomActivityMenuItem[];
}

// 收起侧边栏时保留活动编号，重新展开后仍显示上次的内容。
export interface ActivityState {
    readonly activeId: string | undefined;
    readonly sidebarVisible: boolean;
}

const store = createViewStore<
    ActivityState,
    ActivityRegistration
>(
    "顶部活动",
    {
        activeId: undefined,
        sidebarVisible: false,
    },
);

// 底部菜单独立登记，展开状态由活动栏组件管理。
const bottomMenus = createViewRegistry<BottomActivityRegistration>("底部活动入口");

// 启动时默认展开第一个活动，后续注册不改变用户的选择。
function register(entry: ActivityRegistration): void {
    store.register(entry);
    if (store.read().activeId === undefined) {
        open(entry.id);
    }
}

// 打开指定活动并展开侧边栏，重复打开已显示的活动时保持原状。
function open(id: string): void {
    store.requireView(id);
    const current = store.read();
    if (current.activeId === id && current.sidebarVisible) {
        return;
    }
    store.publish({
        activeId: id,
        sidebarVisible: true,
    });
    log.info(`显示侧边栏：${id}`);
}

// 收起当前侧边栏，重复关闭不再通知订阅者。
function close(): void {
    const current = store.read();
    if (!current.sidebarVisible) {
        return;
    }
    store.publish({
        activeId: current.activeId,
        sidebarVisible: false,
    });
    log.info(`收起侧边栏：${current.activeId}`);
}

// 侧边栏按当前活动编号取出内容，折叠时仍保留已选面板。
export function getActivitySidebar(id: string | undefined) {
    if (id === undefined) {
        return null;
    }
    return store.requireView(id).sidebar;
}

// 工作区内部按注册顺序渲染顶部和底部入口。
export const getActivities = store.list;
export const getBottomMenus = bottomMenus.list;

// 应用可在普通回调中切换活动，React 视图通过 useActivity 读取最新状态。
export const Activity = {
    register,
    registerBottomMenu: bottomMenus.register,
    open,
    close,
    read: store.read,
    subscribe: store.subscribe,
    useActivity: store.useSnapshot,
};
