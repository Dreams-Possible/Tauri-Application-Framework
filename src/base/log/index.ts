// 每次运行按时间顺序向控制台和应用数据目录写入带模块标识的日志。
import { data } from "../../platform";

// 日志目录同时供设置界面识别当前应用的日志文件。
export const LOG_DIRECTORY = "logs";

// 模块名由调用方提供，级别与日志查看器的解析规则一致。
// INFO 记录关键流程节点和函数初始化。
// ERROR 记录明确返回失败的请求。
// WARN 记录非预期或不常见的值。
// DEBUG 仅供临时调试，提交前必须移除调试调用。
export type LogLevel = "debug" | "info" | "warn" | "error";

let currentFileName: string | null = null;
let writeQueue: Promise<void> = Promise.resolve();

// 一条事件只占一行，避免错误信息中的换行被查看器当成其他事件。
function singleLine(text: string): string {
    return text.replace(
        /[\r\n\u2028\u2029]+/g,
        " ",
    );
}

// 解析异常可能包含原始文档或设置片段，只记录错误类型和可定位的位置。
function describeError(reason: unknown): string {
    let detail: string;
    try {
        if (reason instanceof Error && reason.name === "Error") {
            detail = reason.message;
        } else {
            detail = String(reason);
        }
    } catch {
        return "无法转换为文字的异常";
    }
    if (reason instanceof SyntaxError || detail.includes("SyntaxError:")) {
        const position = detail.match(/position \d+|line \d+ column \d+/i);
        if (position) {
            return `SyntaxError (${position[0]})`;
        }
        return "SyntaxError";
    }
    // 限制外部异常的长度，防止一条异常淹没整个日志查看器。
    return detail.slice(
        0,
        1024,
    );
}

// 退出或删除日志前等待此前的写入请求完成。
function flush(): Promise<void> {
    return writeQueue;
}

// 删除当前日志或整个日志目录前切断旧文件的写入，下一条日志将使用新文件。
async function prepareRemoval(segments: readonly string[]): Promise<void> {
    if (segments[0] !== LOG_DIRECTORY) {
        return;
    }
    if (segments.length === 1 || segments[1] === currentFileName) {
        currentFileName = null;
        await flush();
    }
}

// 首次追加时由后端创建文件。每笔写入固定目标文件，轮换时不迁移旧记录。
function queueWrite(
    fileName: string,
    line: string,
): void {
    // 上一笔完成后才发出本次请求，保持文件和控制台的顺序一致。
    function append() {
        return data.append(
            [
                LOG_DIRECTORY,
                fileName,
            ],
            line,
        );
    }

    // 存储故障只能由控制台报告，避免递归写入并保证后续请求仍能执行。
    function handleError(error: unknown) {
        console.error(
            "[ERROR] [log] 追加日志失败",
            describeError(error),
        );
    }

    writeQueue = writeQueue.then(append).catch(handleError);
}

// 上层模块提供事件和可选的失败原因，统一生成控制台与文件共用的记录。
function write(
    level: LogLevel,
    source: string,
    message: string,
    reason?: unknown,
): void {
    const timestamp = new Date().toISOString();
    let text = message;
    if (reason !== undefined) {
        text += `：${describeError(reason)}`;
    }
    const line = singleLine(`[${timestamp}] [${level.toUpperCase()}] [${source}] ${text}`);
    console[level](line);

    if (currentFileName === null) {
        const fileTimestamp = timestamp.replace(
            /[.:]/g,
            "-",
        );
        currentFileName = `${fileTimestamp}-${crypto.randomUUID()}.log`;
    }
    queueWrite(
        currentFileName,
        `${line}\n`,
    );
}

// 每个上层模块只指定一次来源，所有模块共用本次运行的文件和写入队列。
function forModule(source: string) {
    // 调试信息用于排查具体实现。
    function debug(message: string) {
        write(
            "debug",
            source,
            message,
        );
    }

    // 记录初始化、重要操作和状态变化。
    function info(message: string) {
        write(
            "info",
            source,
            message,
        );
    }

    // 记录非预期但仍可继续运行的情况。
    function warn(
        message: string,
        reason?: unknown,
    ) {
        write(
            "warn",
            source,
            message,
            reason,
        );
    }

    // 在当前模块记录失败的操作与原始原因，错误仍由调用方传递。
    function error(
        message: string,
        reason?: unknown,
    ) {
        write(
            "error",
            source,
            message,
            reason,
        );
    }

    return {
        debug,
        info,
        warn,
        error,
    };
}

// 提供模块日志和会话文件管理接口。
export const Log = {
    forModule,
    flush,
    prepareRemoval,
};
