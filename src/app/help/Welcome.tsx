// 欢迎编辑器显示应用标题、常用文件操作和可重新打开的本地记录。
import type { ReactNode } from "react";
import {
    FilePlus2,
    FolderOpen,
    History,
    X,
} from "lucide-react";

import { useI18n } from "../../framework/i18n";
import {
    createFile,
    type DocumentLocation,
    fileShortcuts,
    openFile,
    RecentFiles,
} from "../../workspace";

import "./welcome.css";

// 打开文档与关闭欢迎标签彼此独立，应用可自行决定激活哪个编辑器。
export function Welcome() {
    const { translate } = useI18n();
    const recentFiles = RecentFiles.useRecentFiles();

    // 新建和打开复用文件菜单的未保存保护与错误提示。
    function handleCreate() {
        void createFile(translate);
    }

    // 从系统文件选择框打开已有文件。
    function handleOpen() {
        void openFile(translate);
    }

    // 文件名和所在目录分行展示，重开时始终传递原始完整路径。
    function renderRecent(file: DocumentLocation) {
        let directory = file.path;
        if (directory.endsWith(file.name)) {
            directory = directory.slice(
                0,
                -file.name.length,
            );
        }
        const removeLabel = translate("help.welcome.remove");

        // 读取失败时保留记录，方便重试或手动移除。
        function handleOpenRecent() {
            void openFile(
                translate,
                file.path,
            );
        }

        // 仅移除当前路径，保留其他目录中的同名文件。
        function handleRemove() {
            RecentFiles.remove(file.path);
        }

        return (
            <li key={file.path}>
                <button
                    type="button"
                    className="welcome-reopen"
                    onClick={handleOpenRecent}
                    title={file.path}
                >
                    <span>{file.name}</span>
                    <span className="welcome-directory">{directory}</span>
                </button>
                <button
                    type="button"
                    className="welcome-remove"
                    onClick={handleRemove}
                    title={removeLabel}
                    aria-label={`${removeLabel} ${file.path}`}
                >
                    <X
                        size={15}
                        aria-hidden={true}
                    />
                </button>
            </li>
        );
    }

    // 空列表显示提示，有记录时才提供清空操作。
    let recentContent: ReactNode;
    let clearButton: ReactNode = null;
    if (recentFiles.length === 0) {
        recentContent = (
            <p className="welcome-empty">
                <History
                    size={18}
                    aria-hidden={true}
                />
                {translate("help.welcome.empty")}
            </p>
        );
    } else {
        recentContent = <ul>{recentFiles.map(renderRecent)}</ul>;
        clearButton = (
            <button
                type="button"
                className="welcome-clear"
                onClick={RecentFiles.clear}
            >
                {translate("help.welcome.clear")}
            </button>
        );
    }

    return (
        <div className="help-welcome">
            <h1>{document.title}</h1>
            <div className="welcome-columns">
                <section>
                    <h2>{translate("help.welcome.start")}</h2>
                    <button
                        type="button"
                        className="welcome-action"
                        onClick={handleCreate}
                    >
                        <FilePlus2
                            size={19}
                            aria-hidden={true}
                        />
                        {translate("help.welcome.create")}
                        <kbd>{fileShortcuts.create}</kbd>
                    </button>
                    <button
                        type="button"
                        className="welcome-action"
                        onClick={handleOpen}
                    >
                        <FolderOpen
                            size={19}
                            aria-hidden={true}
                        />
                        {translate("help.welcome.open")}
                        <kbd>{fileShortcuts.open}</kbd>
                    </button>
                </section>
                <section>
                    <div className="welcome-recent-heading">
                        <h2>{translate("help.welcome.recent")}</h2>
                        {clearButton}
                    </div>
                    {recentContent}
                </section>
            </div>
        </div>
    );
}
