// 日志查看窗口直接读取预定义日志目录，支持切换不同日志并删除选中的文件。
import {
    useEffect,
    useRef,
    useState,
} from "react";
import type {
    ChangeEvent,
    ReactNode,
} from "react";
import {
    Log,
    LOG_DIRECTORY,
} from "../../base/log";
import { Dialog } from "../../framework/dialog";
import { useI18n } from "../../framework/i18n";
import { data } from "../../platform";
import type { DataEntry } from "../../platform/data";

const log = Log.forModule("logViewer");

// 一条日志在表格中显示的时间、等级和正文。
interface LogLine {
    timestamp: string;
    level: string;
    message: string;
}

// 日志文件每行以时间、等级开头，不符合格式的内容仍按普通文本显示。
const logLinePattern = /^\[(.*?)] \[(DEBUG|INFO|WARN|ERROR)] ?(.*)$/;

// 只把日志目录中的 .log 文件加入查看列表。
function isLogFile(entry: DataEntry): boolean {
    return entry[1] === "file" && entry[0].endsWith(".log");
}

// 从目录条目中取出文件名，供排序和选择使用。
function getEntryName(entry: DataEntry): string {
    return entry[0];
}

// 将一行日志拆成表格列，无法识别的行保留原始内容。
function parseLogLine(text: string): LogLine {
    const match = logLinePattern.exec(text);
    if (match === null) {
        return {
            timestamp: "",
            level: "RAW",
            message: text,
        };
    }
    return {
        timestamp: match[1],
        level: match[2],
        message: match[3],
    };
}

// 将文件系统错误转换为界面可显示的文字。
function getErrorMessage(error: unknown): string {
    if (error instanceof Error) {
        return error.message;
    }
    return String(error);
}

// 查看当前和历史日志，选中的文件可以刷新或删除。
export function LogViewerView() {
    const { translate } = useI18n();
    const [fileNames, setFileNames] = useState<string[]>([]);
    const [selectedFileName, setSelectedFileName] = useState("");
    const [contents, setContents] = useState("");
    const [loading, setLoading] = useState(true);
    const [deleting, setDeleting] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");
    const initialized = useRef(false);

    // 读取一个日志文件并切换显示内容，历史文件与本次日志共用同一读取方式。
    async function readLog(fileName: string): Promise<void> {
        setSelectedFileName(fileName);
        setContents("");
        setLoading(true);
        setErrorMessage("");
        try {
            const text = await data.read([LOG_DIRECTORY, fileName]);
            setContents(text);
        } catch (error) {
            log.error(
                "读取日志文件失败",
                error,
            );
            setErrorMessage(getErrorMessage(error));
        } finally {
            setLoading(false);
        }
    }

    // 重新扫描日志目录，按文件名中的时间倒序排列，并优先保留当前选择。
    async function loadFiles(): Promise<void> {
        setLoading(true);
        setErrorMessage("");
        try {
            const entries = await data.list([LOG_DIRECTORY]);
            // 日志名以 ISO 时间开头，倒序后第一份通常离当前时间最近。
            const names = entries.filter(isLogFile).map(getEntryName).sort().reverse();
            setFileNames(names);
            // 仅读取首批列表后记录一次，避免刷新或切换文件时不断追加查看日志。
            if (!initialized.current) {
                initialized.current = true;
                log.info("日志列表初始化完成");
            }

            let nextFileName = "";
            if (names.includes(selectedFileName)) {
                nextFileName = selectedFileName;
            } else if (names.length > 0) {
                nextFileName = names[0];
            }

            if (nextFileName === "") {
                setSelectedFileName("");
                setContents("");
                setLoading(false);
                return;
            }
            await readLog(nextFileName);
        } catch (error) {
            log.error(
                "读取日志目录失败",
                error,
            );
            setErrorMessage(getErrorMessage(error));
            setLoading(false);
        }
    }

    // 窗口挂载后立即读取日志目录，关闭窗口时由工作区统一卸载内容。
    function initializeViewer(): void {
        void loadFiles();
    }

    useEffect(initializeViewer, []);

    // 用户通过下拉框在当前日志和历史日志之间切换。
    function handleLogChange(event: ChangeEvent<HTMLSelectElement>): void {
        void readLog(event.target.value);
    }

    // 刷新文件列表和当前内容，使运行期间新写入的日志可见。
    function handleRefresh(): void {
        void loadFiles();
    }

    // 删除选中的日志文件，随后显示剩余文件中最新的一份。
    async function handleDelete(): Promise<void> {
        if (selectedFileName === "") {
            return;
        }

        const segments = [
            LOG_DIRECTORY,
            selectedFileName,
        ];
        let operation = "显示日志删除确认框";
        setDeleting(true);
        setErrorMessage("");
        try {
            // 等待用户明确确认，取消或弹窗调用失败时都保留原文件。
            const confirmed = await Dialog.confirm(
                `${selectedFileName}\n${translate("setting.logs.deleteConfirmation")}`,
            );
            if (!confirmed) {
                return;
            }
            // 删除当前会话日志时先切换写入目标，防止成功记录重新创建原文件。
            operation = "准备删除日志文件";
            await Log.prepareRemoval(segments);
            operation = "删除日志文件";
            await data.remove(segments);
            log.info("删除日志文件成功");
            // 写入成功记录后重新扫描，新会话文件也应出现在列表中。
            await Log.flush();
            await loadFiles();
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

    // 为下拉框生成按时间排列的日志文件选项。
    function renderFileOption(fileName: string): ReactNode {
        return (
            <option
                key={fileName}
                value={fileName}
            >
                {fileName}
            </option>
        );
    }

    // 将一行日志渲染为带等级标识的表格行。
    function renderLogLine(text: string, index: number): ReactNode {
        if (text === "") {
            return null;
        }
        const line = parseLogLine(text);
        return (
            <div
                key={index}
                className="log-viewer-row"
                data-level={line.level.toLowerCase()}
            >
                <span className="log-viewer-level">{line.level}</span>
                <time className="log-viewer-time">{line.timestamp}</time>
                <span className="log-viewer-message">{line.message}</span>
            </div>
        );
    }

    // 按读取状态显示提示或日志表格，空文件与没有日志文件分别说明。
    function renderContent(): ReactNode {
        if (loading) {
            return <p className="log-viewer-status">{translate("setting.logs.loading")}</p>;
        }
        if (errorMessage !== "") {
            return <p className="log-viewer-status" role="alert">{errorMessage}</p>;
        }
        if (selectedFileName === "") {
            return <p className="log-viewer-status">{translate("setting.logs.noFiles")}</p>;
        }
        if (contents.trim() === "") {
            return <p className="log-viewer-status">{translate("setting.logs.empty")}</p>;
        }
        return (
            <div className="log-viewer-table">
                <div className="log-viewer-header">
                    <span>{translate("setting.logs.level")}</span>
                    <span>{translate("setting.logs.time")}</span>
                    <span>{translate("setting.logs.message")}</span>
                </div>
                {contents.split("\n").map(renderLogLine)}
            </div>
        );
    }

    return (
        <section className="log-viewer">
            <div className="log-viewer-toolbar">
                <select
                    aria-label={translate("setting.logs.file")}
                    value={selectedFileName}
                    disabled={fileNames.length === 0 || deleting}
                    onChange={handleLogChange}
                >
                    {fileNames.map(renderFileOption)}
                </select>
                <button
                    type="button"
                    disabled={selectedFileName === "" || deleting}
                    onClick={handleRefresh}
                >
                    {translate("setting.logs.refresh")}
                </button>
                <button
                    type="button"
                    className="log-viewer-delete"
                    disabled={selectedFileName === "" || deleting}
                    onClick={handleDelete}
                >
                    {translate("setting.logs.delete")}
                </button>
            </div>
            {renderContent()}
        </section>
    );
}
