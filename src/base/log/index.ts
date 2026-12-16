// 将运行消息显示在控制台，日志文件初始化后也按记录顺序保存。
import { data } from "../../platform";

// 所有运行日志统一保存在应用数据目录的这个文件夹中。
export const LOG_DIRECTORY = "logs";

// 日志消息的四种级别。
export type LogLevel = "debug" | "info" | "warn" | "error";

// 记住本次日志文件和待写入的记录。初始化前只在控制台显示消息。
let initialized = false;
let currentFileName: string | null = null;
let writeQueue: Promise<void> = Promise.resolve();

// 等上一笔日志写入结束后，再把本次内容追加到指定日志文件。
function queueWrite(fileName: string, contents: string): Promise<void> {
    // 追加本次排队的日志内容。
    function operation() {
        return data.append([LOG_DIRECTORY, fileName], contents);
    }

    // 将写入错误报告到控制台，让后续日志继续写入。
    function handleError(error: unknown) {
        console.error("写入日志文件失败", error);
    }

    writeQueue = writeQueue.then(operation).catch(handleError);
    return writeQueue;
}

// 首次记录日志时由模块内部创建本次运行的文件，调用方不需要管理初始化时机。
function initialize(): void {
    if (initialized) {
        return;
    }

    const timestamp = new Date().toISOString();
    const fileTimestamp = timestamp.replace(/[.:]/g, "-");
    currentFileName = `${fileTimestamp}-${crypto.randomUUID()}.log`;
    initialized = true;

    // 先创建空文件，随后的日志会按顺序写到这个文件。
    void queueWrite(currentFileName, "");
}

// 在控制台显示带时间和级别的消息，初始化后同时追加到日志文件。
export function log(level: LogLevel, message: string) {
    // 第一次记录时自动准备日志文件，后续记录沿用同一个文件。
    if (!initialized) {
        initialize();
    }

    const timestamp = new Date().toISOString();
    const prefix = `[${timestamp}] [${level.toUpperCase()}]`;
    console[level](prefix, message);
    if (currentFileName === null) {
        return;
    }
    void queueWrite(currentFileName, `${prefix} ${message}\n`);
}

// 记录调试信息。
export function debug(message: string) {
    log("debug", message);
}

// 记录普通运行信息。
export function info(message: string) {
    log("info", message);
}

// 记录警告信息。
export function warn(message: string) {
    log("warn", message);
}

// 记录错误信息。
export function error(message: string) {
    log("error", message);
}

// 供其他模块按级别记录消息，文件初始化完全由日志模块内部负责。
export const Log = {
    debug,
    info,
    warn,
    error,
};
