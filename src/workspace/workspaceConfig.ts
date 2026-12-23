// 读取和保存工作区的最近文件记录，并通知订阅者。
import {
    Config,
    CONFIG_DIRECTORY,
    type JsonValue,
} from "../base/config";
import { Log } from "../base/log";
import type { DocumentLocation } from "../platform";

import defaults from "./config.json";

const log = Log.forModule("workspaceConfig");
const configName = "workspace";

// 最近列表只保留十个不同位置，同名文件按完整路径区分。
const recentLimit = 10;

// 启动和配置删除后使用默认值，文档内容始终由 Work 管理。
interface WorkspaceSettings {
    readonly recentFiles: readonly DocumentLocation[];
}

let settings: WorkspaceSettings = defaults;
let needsInitialization = true;
const listeners = new Set<() => void>();

// 配置模块只检查数组本身，这里过滤无效条目并保留每个路径的第一条记录。
function readRecentFiles(value: JsonValue): DocumentLocation[] {
    const files: DocumentLocation[] = [];
    if (!Array.isArray(value)) {
        return files;
    }
    const paths = new Set<string>();
    for (const file of value) {
        if (!file || typeof file !== "object" || Array.isArray(file)
            || typeof file.name !== "string" || !file.name
            || typeof file.path !== "string" || !file.path
            || paths.has(file.path)) {
            log.warn("已跳过无效或重复的最近文件记录");
            continue;
        }
        paths.add(file.path);
        files.push({
            name: file.name,
            path: file.path,
        });
        if (files.length === recentLimit) {
            break;
        }
    }
    return files;
}

// 先准备工作区配置，初次使用或用户手动删除配置后按默认值重建。
async function prepareConfig() {
    const result = await Config.initialize(
        configName,
        defaults,
    );
    if (result.status === "restored") {
        log.warn(
            "工作区配置无效，已备份并恢复默认值",
            result.reason,
        );
    }
    needsInitialization = false;
}

// 挂载前恢复工作区的最近文件列表。
export async function initializeWorkspace(): Promise<void> {
    try {
        await prepareConfig();
        const values = await Config.readAll(configName);
        settings = {
            recentFiles: readRecentFiles(values.recentFiles),
        };
        log.info("工作区配置初始化完成");
    } catch (error) {
        log.error(
            "读取工作区配置失败，使用默认值",
            error,
        );
    }
}

// 发布配置快照，已挂载的视图可立即显示新设置。
function publish(next: WorkspaceSettings) {
    settings = next;
    for (const listener of listeners) {
        listener();
    }
}

// 工作区内部共用配置变更通知，各视图自行读取需要的那部分数据。
export function subscribeToConfig(listener: () => void) {
    listeners.add(listener);
    // 移除本次订阅。
    return function unsubscribe() {
        listeners.delete(listener);
    };
}

// 同一次配置变更前返回稳定的快照。
function read() {
    return settings;
}

// 将最近记录直接交给配置模块，保存历史失败不影响已完成的文档操作。
async function persist(files: DocumentLocation[]): Promise<void> {
    try {
        if (needsInitialization) {
            await prepareConfig();
        }
        await Config.writeValue(
            configName,
            "recentFiles",
            files,
        );
    } catch (error) {
        log.error(
            "保存工作区配置失败",
            error,
        );
    }
}

// 保存最近文件时与读取配置使用同一容量上限。
export function setRecentFiles(entries: DocumentLocation[]) {
    const files = entries.slice(
        0,
        recentLimit,
    );
    publish({ recentFiles: files });
    void persist(files);
}

// 只提供工作区实际使用的配置操作，保留文件路径原文。
export const WorkspaceConfig = {
    read,
    // 用户从数据管理中删除配置后，同步清空内存中的历史。
    onDataRemoved(segments: readonly string[]) {
        if (segments[0] === CONFIG_DIRECTORY
            && (segments.length === 1 || segments[1] === `${configName}.json`)) {
            needsInitialization = true;
            publish(defaults);
        }
    },
};
