// 最近文件随工作区记录，关闭显示列表的标签后仍跟踪文档位置变化。
import { useSyncExternalStore } from "react";

import { Log } from "../base/log";
import type { DocumentLocation } from "../platform";

import { SpaceFile } from "./spaceFile";
import {
    setRecentFiles,
    subscribeToConfig,
    WorkspaceConfig,
} from "./workspaceConfig";

const log = Log.forModule("recentFiles");

// 直接读取当前最近文件列表，列表未变时保持同一份只读快照。
function read(): readonly DocumentLocation[] {
    return WorkspaceConfig.read().recentFiles;
}

// 仅在最近文件列表发生变化时刷新视图。
function useRecentFiles(): readonly DocumentLocation[] {
    return useSyncExternalStore(
        subscribeToConfig,
        read,
    );
}

// 返回其余记录，供移除单条和将已有文件移到顶部时复用。
function withoutPath(path: string) {
    // 路径按后端返回的原文比较，保留其他目录中的同名文件。
    function keepOtherFile(file: DocumentLocation) {
        return file.path !== path;
    }
    return read().filter(keepOtherFile);
}

// 跟随工作区订阅成功发布的文档，只保留上次的编号和路径，避免持有旧的文档内容。
export function trackRecentFiles() {
    let previousId: number | undefined;
    let previousPath: string | null | undefined;

    // 新打开、首次保存和另存为更新记录，编辑和原地保存不改变历史。
    function recordDocument() {
        const file = SpaceFile.read();
        if (previousId === file?.id && previousPath === file?.path) {
            return;
        }
        previousId = file?.id;
        previousPath = file?.path;
        if (!file || file.path === null || read()[0]?.path === file.path) {
            return;
        }
        const files = withoutPath(file.path);
        files.unshift({
            name: file.name,
            path: file.path,
        });
        setRecentFiles(files);
        log.info(`更新最近文件，ID=${file.id}`);
    }

    recordDocument();
    return SpaceFile.subscribe(recordDocument);
}

// 应用统一从这里读取、订阅和清理最近记录，不影响当前文档和磁盘文件。
export const RecentFiles = {
    read,
    useRecentFiles,
    // 即使文件已失效，也允许从最近列表移除。
    remove(path: string) {
        setRecentFiles(withoutPath(path));
        log.info("已移除最近文件记录");
    },
    // 清空历史不关闭当前文档。
    clear() {
        setRecentFiles([]);
        log.info("已清空最近文件记录");
    },
};
