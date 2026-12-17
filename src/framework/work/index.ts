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

// 定义工作区提供的打开、保存和关闭文件操作。
interface FileActions {
    open: () => Promise<void>;
    save: () => Promise<void>;
    close: () => Promise<void>;
}

let actions: FileActions | undefined;
let busy = false;

// 文件操作完成前禁止交叠执行，避免同时打开两份文件或保存到已关闭的文件。
async function run(action: keyof FileActions): Promise<void> {
    if (!actions) {
        throw new Error("尚未注册工作区数据");
    }
    if (busy) {
        throw new Error("正在处理工作区文件");
    }
    busy = true;
    try {
        await actions[action]();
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
            throw new Error("工作区未打开文件");
        }
        if (busy) {
            throw new Error("正在处理工作区文件");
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

    // 一个窗口只打开一份工作区文件，先关闭当前文件才能再次打开。
    async function open() {
        if (current) {
            throw new Error("请先关闭当前工作区文件");
        }
        const next = await registration.open();
        if (!next) {
            return;
        }
        publish({
            ...next,
            modified: false,
        });
    }

    // 写入成功后才清除未保存标记。
    async function save() {
        if (!current) {
            throw new Error("工作区未打开文件");
        }
        const name = await registration.save(current);
        publish({
            ...current,
            name,
            modified: false,
        });
    }

    // 有未保存的修改时拒绝关闭，文件关闭成功后清空当前文档。
    async function close() {
        if (!current) {
            return;
        }
        if (current.modified) {
            throw new Error("请先保存当前工作区文件");
        }
        await registration.close(current.id);
        publish(null);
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
    };
}

// 提供工作区数据注册和文件操作的统一入口。
export const Work = {
    register,
    open() {
        return run("open");
    },
    save() {
        return run("save");
    },
    close() {
        return run("close");
    },
};
