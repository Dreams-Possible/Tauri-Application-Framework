// 管理当前窗口的编辑器标签。关闭标签不关闭工作区文档。
import { Log } from "../base/log";

import { createViewStore } from "./viewStore";

const log = Log.forModule("editor");

// 标签按打开顺序排列，最后一个标签关闭后没有活动编辑器。
export interface EditorState {
    readonly openEditorIds: readonly string[];
    readonly activeEditorId: string | undefined;
}

const store = createViewStore<EditorState>(
    "工作区编辑器",
    {
        openEditorIds: [],
        activeEditorId: undefined,
    },
);

// 打开新标签或切换到已有标签，重复打开当前标签无需刷新。
function open(id: string): void {
    store.requireView(id);
    const current = store.read();
    if (current.activeEditorId === id) {
        return;
    }

    let openEditorIds = current.openEditorIds;
    if (openEditorIds.includes(id)) {
        log.info(`切换到已打开的编辑器：${id}`);
    } else {
        openEditorIds = [
            ...openEditorIds,
            id,
        ];
        log.info(`打开编辑器：${id}`);
    }
    store.publish({
        openEditorIds,
        activeEditorId: id,
    });
}

// 关闭活动标签时优先选择右侧标签，没有右侧标签时选择左侧标签。
function close(id: string): void {
    const current = store.read();
    const closingIndex = current.openEditorIds.indexOf(id);
    if (closingIndex < 0) {
        log.warn(`忽略关闭请求，编辑器未打开：${id}`);
        return;
    }

    // 其他标签保持原有顺序，关闭非活动标签时保留当前焦点。
    function keepEditor(openId: string) {
        return openId !== id;
    }
    const openEditorIds = current.openEditorIds.filter(keepEditor);
    let activeEditorId = current.activeEditorId;
    if (activeEditorId === id) {
        activeEditorId = openEditorIds[closingIndex] ?? openEditorIds[closingIndex - 1];
    }
    store.publish({
        openEditorIds,
        activeEditorId,
    });
    log.info(`关闭编辑器：${id}`);
}

// 根据本次渲染选中的编号取得对应内容，空编辑区不挂载视图。
export function getEditorView(id: string | undefined) {
    if (id === undefined) {
        return null;
    }
    return store.requireView(id).view;
}

// 应用可在普通函数中操作标签，React 视图通过 useEditors 订阅。
export const Editor = {
    register: store.register,
    open,
    close,
    read: store.read,
    subscribe: store.subscribe,
    useEditors: store.useSnapshot,
};
