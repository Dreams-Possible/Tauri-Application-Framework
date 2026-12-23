// 工作区一次只显示一份右键菜单，应用在触发时提供坐标和命令。
import { Log } from "../base/log";

import type { MenuItem } from "./MenuItems";
import { createViewStore } from "./viewStore";

const log = Log.forModule("contextMenu");

// React 和原生右键事件都可直接提供窗口内的坐标。
interface MenuPosition {
    readonly clientX: number;
    readonly clientY: number;
}

// 只保存坐标和本次的命令列表，避免保留整个鼠标事件。
interface ContextMenuState extends MenuPosition {
    readonly items: readonly MenuItem[];
}

const store = createViewStore<ContextMenuState | null>(
    "右键菜单",
    null,
);

// 关闭后释放本次菜单的命令回调。
function close(): void {
    if (store.read()) {
        store.publish(null);
        log.info("关闭右键菜单");
    }
}

// 再次打开时直接替换原菜单，没有可用命令时收起菜单。
function open(
    position: MenuPosition,
    items: readonly MenuItem[],
): void {
    if (items.length === 0) {
        close();
        return;
    }
    store.publish({
        clientX: position.clientX,
        clientY: position.clientY,
        items,
    });
    log.info(`打开右键菜单，共 ${items.length} 项`);
}

// 只有工作区的浮层需要订阅菜单变化。
export const useContextMenu = store.useSnapshot;

// 应用可在普通回调中打开或关闭菜单。
export const ContextMenu = {
    open,
    close,
};
