// 管理工作区内的前置窗口，同一时间只显示一个已注册的视图。
import { Log } from "../base/log";

import {
    createViewStore,
    type ViewRegistration,
} from "./viewStore";

const log = Log.forModule("frontWindow");
const store = createViewStore<ViewRegistration | null>(
    "前置窗口",
    null,
);

// 打开指定窗口，已有其他窗口时直接替换其内容。
function open(id: string): void {
    const next = store.requireView(id);
    const current = store.read();
    if (current === next) {
        return;
    }
    if (current) {
        log.info(`将前置窗口从 ${current.id} 切换到 ${id}`);
    } else {
        log.info(`打开前置窗口：${id}`);
    }
    store.publish(next);
}

// 关闭当前前置窗口，不影响编辑器标签和正在编辑的文档。
function close(): void {
    const current = store.read();
    if (current) {
        store.publish(null);
        log.info(`关闭前置窗口：${current.id}`);
    }
}

// 普通函数和底部菜单可直接打开或关闭窗口，界面按当前注册项渲染。
export const FrontWindow = {
    register: store.register,
    open,
    close,
    read: store.read,
    subscribe: store.subscribe,
    useFrontWindow: store.useSnapshot,
};
