// 显示当前文件名和未保存标记，状态栏不保留文档内容。
import {
    type ReactNode,
    useSyncExternalStore,
} from "react";

import { useI18n } from "../framework/i18n";

import { SpaceFile } from "./spaceFile";

// 只读取用于显示的文件名，未打开文件时由界面提供提示。
function readFileName() {
    return SpaceFile.read()?.name;
}

// 关闭文档后同时清除未保存标记。
function hasUnsavedChanges() {
    return SpaceFile.read()?.modified ?? false;
}

// 分别订阅文件名和修改标记，避免 React 在切换后保留上一份文档的数据。
export function FileStatus() {
    const { translate } = useI18n();
    const fileName = useSyncExternalStore(
        SpaceFile.subscribe,
        readFileName,
    );
    const modified = useSyncExternalStore(
        SpaceFile.subscribe,
        hasUnsavedChanges,
    );
    const name = fileName ?? translate("workspace.file.empty");

    // 修改标记独立于文件名，长文件名被截断时仍能看出有未保存的修改。
    let marker: ReactNode = null;
    if (modified) {
        const hint = translate("workspace.file.unsaved");
        marker = (
            <span
                role="img"
                aria-label={hint}
                title={hint}
            >
                ●
            </span>
        );
    }

    return (
        <>
            <span
                className="workspace-file-name"
                role="status"
                title={name}
            >
                {name}
            </span>
            {marker}
        </>
    );
}
