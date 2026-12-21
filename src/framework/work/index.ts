// 管理工作区的当前文档，统一处理文件操作和内容变更通知。
import { useSyncExternalStore } from "react";

// 记录文件编号、名称和内容，保存和关闭时用编号识别文件。
export interface WorkDocument<T> {
    readonly id: number;
    readonly name: string;
    readonly data: T;
}

// 打开时取消选择返回 null，保存成功返回文件名，失败时抛出错误。
export interface WorkRegistration<T> {
    open: () => Promise<WorkDocument<T> | null>;
    save: (document: WorkDocument<T>) => Promise<string>;
    close: (id: number) => Promise<void>;
}

// 工作区提供交互方式，文档管理只根据用户选择决定是否继续。
export type ResolveChanges = (name: string) => Promise<"save" | "discard" | "cancel">;

// 便于界面按原因提供翻译，不依赖错误消息的具体措辞。
export class WorkError extends Error {
    readonly code: "busy" | "noFile" | "unregistered";

    // 记录文件操作被拒绝的原因。
    constructor(code: WorkError["code"]) {
        super(code);
        this.code = code;
    }
}

// 切换或关闭文档时，保留失败的具体步骤，避免把写入错误误报为打开或关闭失败。
export class WorkStepError extends Error {
    readonly step: "save" | "close";

    // 将内部步骤和底层错误一起交给调用方处理。
    constructor(
        step: WorkStepError["step"],
        reason: unknown,
    ) {
        super(String(reason));
        this.step = step;
    }
}

// 取消打开或取消关闭时返回 false，供退出流程判断是否可以继续。
interface FileActions {
    open: (resolve: ResolveChanges) => Promise<boolean>;
    save: () => Promise<boolean>;
    close: (resolve: ResolveChanges) => Promise<boolean>;
}

let actions: FileActions | undefined;
let busy = false;

// 从询问保存意愿到完成文件切换期间，禁止交叠操作或修改正在处理的内容。
async function run(operation: (files: FileActions) => Promise<boolean>): Promise<boolean> {
    if (!actions) {
        throw new WorkError("unregistered");
    }
    if (busy) {
        throw new WorkError("busy");
    }
    busy = true;
    try {
        return await operation(actions);
    } finally {
        busy = false;
    }
}

// 注册文件读写方式，返回读取、订阅和修改当前文档的接口。
function register<T>(registration: WorkRegistration<T>) {
    if (actions) {
        throw new Error("工作区数据已注册");
    }

    // 记录当前文档及其内容是否存在未保存的修改。
    type Snapshot = WorkDocument<T> & { readonly modified: boolean };
    let current: Snapshot | null = null;
    const listeners = new Set<() => void>();

    // 订阅文档变化，返回用于取消本次订阅的函数。
    function subscribe(listener: () => void) {
        listeners.add(listener);
        return () => {
            listeners.delete(listener);
        };
    }

    // 读取当前文档，未打开文件时返回 null。
    function read() {
        return current;
    }

    // 替换当前文档并通知所有订阅者重新读取。
    function publish(next: Snapshot | null) {
        current = next;
        for (const listener of listeners) {
            listener();
        }
    }

    // 读取当前文档，在文档变化时触发组件更新。
    function useDocument() {
        return useSyncExternalStore(
            subscribe,
            read,
        );
    }

    // 根据当前内容生成新内容，内容引用改变时将文档标记为未保存。
    function update(change: (data: T) => T) {
        if (!current) {
            throw new WorkError("noFile");
        }
        if (busy) {
            throw new WorkError("busy");
        }
        const data = change(current.data);
        if (data !== current.data) {
            publish({
                ...current,
                data,
                modified: true,
            });
        }
    }

    // 写入成功后才清除未保存标记，写入失败时原文档仍可继续编辑。
    async function save() {
        if (!current) {
            throw new WorkError("noFile");
        }
        const name = await registration.save(current);
        publish({
            ...current,
            name,
            modified: false,
        });
        return true;
    }

    // 仅在文件有修改时询问用户，只有明确选择不保存才允许放弃修改。
    async function canLeave(resolve: ResolveChanges) {
        if (!current?.modified) {
            return true;
        }
        const choice = await resolve(current.name);
        if (choice === "save") {
            // 沿用本次操作的锁，避免重新进入公共保存入口。
            try {
                return await save();
            } catch (error) {
                throw new WorkStepError(
                    "save",
                    error,
                );
            }
        }
        return choice === "discard";
    }

    // 新文件读入成功后再释放旧文件，取消选择或解码失败时仍能继续编辑原文件。
    async function open(resolve: ResolveChanges) {
        if (!await canLeave(resolve)) {
            return false;
        }
        const next = await registration.open();
        if (!next) {
            return false;
        }
        if (current) {
            try {
                await registration.close(current.id);
            } catch (error) {
                // 旧文件仍是当前文档，回收未接管的新文件编号。
                await registration.close(next.id);
                throw new WorkStepError(
                    "close",
                    error,
                );
            }
        }
        publish({
            ...next,
            modified: false,
        });
        return true;
    }

    // 文件菜单与窗口退出共用此入口，确认后仍须等待后端关闭成功。
    async function close(resolve: ResolveChanges) {
        if (!current) {
            return true;
        }
        if (!await canLeave(resolve)) {
            return false;
        }
        await registration.close(current.id);
        publish(null);
        return true;
    }

    actions = {
        open,
        save,
        close,
    };
    return {
        useDocument,
        read,
        update,
        subscribe,
    };
}

// 提供工作区数据注册和文件操作的统一入口。
export const Work = {
    register,
    // 切换到用户选择的文档。
    open(resolve: ResolveChanges) {
        return run(function openFile(files) {
            return files.open(resolve);
        });
    },
    // 将当前文档写入磁盘。
    save() {
        return run(function saveFile(files) {
            return files.save();
        });
    },
    // 关闭文档，取消时向调用方返回 false。
    close(resolve: ResolveChanges) {
        return run(function closeFile(files) {
            return files.close(resolve);
        });
    },
};
