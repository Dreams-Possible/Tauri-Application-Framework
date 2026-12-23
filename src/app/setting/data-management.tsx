// 数据管理窗口展示应用数据目录，并允许用户选择和删除不再需要的文件或文件夹。
import {
    useEffect,
    useRef,
    useState,
} from "react";
import type { ReactNode } from "react";
import {
    File,
    Folder,
} from "lucide-react";
import { CONFIG_DIRECTORY } from "../../base/config";
import {
    Log,
    LOG_DIRECTORY,
} from "../../base/log";
import { Dialog } from "../../framework/dialog";
import { useI18n } from "../../framework/i18n";
import { data } from "../../platform";
import type { DataEntry } from "../../platform/data";
import { WorkspaceConfig } from "../../workspace";
import { onHelpDataRemoved } from "../help/preferences";

const log = Log.forModule("dataManagement");

// 已知目录名称对应界面上的用途说明，其他目录不添加标识。
const directoryPurposeKeys = new Map<string, string>([
    [CONFIG_DIRECTORY, "setting.data.configs"],
    [LOG_DIRECTORY, "setting.data.logs"],
]);

// 将后端或文件系统返回的错误转换为可显示的文字。
function getErrorMessage(error: unknown): string {
    if (error instanceof Error) {
        return error.message;
    }
    return String(error);
}

// 浏览当前应用数据目录，选中条目后可通过统一数据接口删除。
export function DataManagementView() {
    const { translate } = useI18n();
    const [currentPath, setCurrentPath] = useState<string[]>([]);
    const [entries, setEntries] = useState<DataEntry[]>([]);
    const [selectedEntry, setSelectedEntry] = useState<DataEntry | null>(null);
    const [loading, setLoading] = useState(true);
    const [deleting, setDeleting] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");
    const initialized = useRef(false);

    // 读取指定目录的直接子项，并同步列表的加载和错误状态。
    async function loadEntries(path: readonly string[]): Promise<void> {
        setLoading(true);
        setErrorMessage("");
        try {
            const nextEntries = await data.list(path);
            setEntries(nextEntries);
            // 同一窗口只记录首次加载，切换目录或刷新列表时不重复报告初始化。
            if (!initialized.current) {
                initialized.current = true;
                log.info("数据管理目录初始化完成");
            }
        } catch (error) {
            log.error(
                "读取应用数据目录失败",
                error,
            );
            setEntries([]);
            setErrorMessage(getErrorMessage(error));
        } finally {
            setLoading(false);
        }
    }

    // 切换目录后重新读取内容，并清除上一个目录中的选择。
    function loadCurrentDirectory(): void {
        setSelectedEntry(null);
        void loadEntries(currentPath);
    }

    useEffect(loadCurrentDirectory, [currentPath]);

    // 返回当前目录的上一级，根目录下不执行任何操作。
    function handleOpenParent(): void {
        if (currentPath.length === 0) {
            return;
        }
        setCurrentPath(currentPath.slice(0, -1));
    }

    // 删除当前选中的文件或文件夹，成功后刷新所在目录。
    async function handleDelete(): Promise<void> {
        if (selectedEntry === null) {
            return;
        }

        const selectedName = selectedEntry[0];
        const segments = [
            ...currentPath,
            selectedName,
        ];
        let operation = "显示应用数据删除确认框";
        setDeleting(true);
        setErrorMessage("");
        try {
            // 等待用户明确确认，取消或弹窗调用失败时都保留原文件。
            const confirmed = await Dialog.confirm(
                `${selectedName}\n${translate("setting.data.deleteConfirmation")}`,
            );
            if (!confirmed) {
                return;
            }
            // 删除当前会话日志或日志目录时，后续日志需要写入新文件。
            operation = "准备删除应用数据";
            await Log.prepareRemoval(segments);
            operation = "删除应用数据";
            await data.remove(segments);
            WorkspaceConfig.onDataRemoved(segments);
            onHelpDataRemoved(segments);
            log.info("删除应用数据成功");
            // 轮换日志后等新文件落盘，再更新日志目录或其上级列表。
            if (segments[0] === LOG_DIRECTORY) {
                await Log.flush();
            }
            setSelectedEntry(null);
            await loadEntries(currentPath);
        } catch (error) {
            log.error(
                `${operation}失败`,
                error,
            );
            setErrorMessage(getErrorMessage(error));
        } finally {
            setDeleting(false);
        }
    }

    // 将一个目录条目渲染为可选择行，文件夹另外提供进入目录的操作。
    function renderEntry(entry: DataEntry): ReactNode {
        const name = entry[0];
        const type = entry[1];
        const isSelected = selectedEntry !== null && selectedEntry[0] === name;
        const purposeKey = directoryPurposeKeys.get(name);

        // 点击行主体只改变选择，不触发文件夹跳转。
        function handleSelect(): void {
            setSelectedEntry(entry);
        }

        // 进入这个文件夹，由目录状态变化触发新列表加载。
        function handleOpen(): void {
            setCurrentPath([...currentPath, name]);
        }

        let icon = <File size={16} aria-hidden={true} />;
        let openButton: ReactNode = null;
        let purposeBadge: ReactNode = null;
        if (type === "directory") {
            icon = <Folder size={16} aria-hidden={true} />;
            openButton = (
                <button
                    type="button"
                    className="data-management-open"
                    onClick={handleOpen}
                >
                    {translate("setting.data.open")}
                </button>
            );
            if (purposeKey !== undefined) {
                purposeBadge = (
                    <span className="data-management-purpose">
                        {translate(purposeKey)}
                    </span>
                );
            }
        }

        return (
            <li
                key={name}
                className="data-management-entry"
                data-selected={isSelected}
            >
                <button
                    type="button"
                    className="data-management-entry-select"
                    aria-pressed={isSelected}
                    onClick={handleSelect}
                >
                    {icon}
                    <span className="data-management-entry-name">{name}</span>
                    {purposeBadge}
                </button>
                {openButton}
            </li>
        );
    }

    // 按当前读取状态显示提示或目录列表，避免空列表被误认为读取失败。
    function renderContent(): ReactNode {
        if (loading) {
            return <p className="data-management-status">{translate("setting.data.loading")}</p>;
        }
        if (errorMessage !== "") {
            return <p className="data-management-status" role="alert">{errorMessage}</p>;
        }
        if (entries.length === 0) {
            return <p className="data-management-status">{translate("setting.data.empty")}</p>;
        }
        return <ul className="data-management-list">{entries.map(renderEntry)}</ul>;
    }

    let currentDirectory = translate("setting.data.root");
    if (currentPath.length > 0) {
        currentDirectory = currentPath.join(" / ");
    }

    return (
        <section className="data-management">
            <div className="data-management-toolbar">
                <button
                    type="button"
                    disabled={currentPath.length === 0}
                    onClick={handleOpenParent}
                >
                    {translate("setting.data.parent")}
                </button>
                <span
                    className="data-management-path"
                    title={currentDirectory}
                >
                    {currentDirectory}
                </span>
                <button
                    type="button"
                    className="data-management-delete"
                    disabled={selectedEntry === null || deleting}
                    onClick={handleDelete}
                >
                    {translate("setting.data.delete")}
                </button>
            </div>
            {renderContent()}
        </section>
    );
}
