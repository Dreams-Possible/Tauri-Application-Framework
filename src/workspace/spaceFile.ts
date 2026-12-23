// 工作区按应用注册的文件格式新建和读取文档，保存时才将当前内容编码为字节。
import { Log } from "../base/log";
import { Work } from "../framework/work";
import type { WorkDocument } from "../framework/work";
import {
    documents,
    type DocumentLocation,
    type OpenedDocument,
} from "../platform";

const log = Log.forModule("spaceFile");

// 每次新建都生成独立的初始内容，打开和保存使用同一格式解码和编码。
export interface FileFormat<T> {
    create: () => T;
    decode: (bytes: number[]) => T;
    encode: (data: T) => number[];
}

// 从首次新建或打开文件起固定格式，确保保存时仍按原来的规则编码。
let format: FileFormat<unknown> | undefined;
let started = false;

// 先准备初始内容，避免应用初始化失败时留下未使用的后端编号。
async function create(name: string): Promise<WorkDocument<unknown>> {
    started = true;
    try {
        // 未注册文件格式时，每份文档从独立的空字节数组开始。
        let data: unknown = [];
        if (format) {
            data = format.create();
        }
        const id = await documents.create();
        return {
            id,
            name,
            path: null,
            data,
        };
    } catch (error) {
        log.error(
            "新建工作区文档失败",
            error,
        );
        throw error;
    }
}

// 关闭文件与解码失败后的回收共用同一处编号释放逻辑。
async function close(id: number): Promise<void> {
    try {
        await documents.close(id);
    } catch (error) {
        log.error(
            `释放文档编号失败，ID=${id}`,
            error,
        );
        throw error;
    }
}

// 两种打开方式共用解码流程，解析失败时释放新分配的文件编号。
async function open(path: string | null): Promise<WorkDocument<unknown> | null> {
    started = true;
    let file: OpenedDocument | null;
    try {
        file = await documents.open(path);
    } catch (error) {
        log.error(
            "读取所选文件失败",
            error,
        );
        throw error;
    }
    if (!file) {
        return null;
    }

    let data: unknown = file.bytes;
    if (format) {
        try {
            data = format.decode(file.bytes);
        } catch (error) {
            log.error(
                `解码所选文件失败，ID=${file.id}`,
                error,
            );
            await close(file.id);
            throw error;
        }
    }
    return {
        id: file.id,
        name: file.name,
        path: file.path,
        data,
    };
}

// 保存和另存为共用编码流程，将实际写入位置或取消结果交给 Work。
async function save(
    file: WorkDocument<unknown>,
    saveAs: boolean,
): Promise<DocumentLocation | null> {
    let bytes: number[];
    if (format) {
        try {
            bytes = format.encode(file.data);
        } catch (error) {
            log.error(
                `编码当前文档失败，ID=${file.id}`,
                error,
            );
            throw error;
        }
    } else {
        // 未指定格式时，新建和打开的文档都直接保存字节数组。
        if (!Array.isArray(file.data)) {
            log.error("未注册文件格式且文档内容不是字节数组");
            throw new Error("工作区文件内容必须是字节数组");
        }
        bytes = file.data;
    }
    try {
        return await documents.save(
            file.id,
            bytes,
            saveAs,
        );
    } catch (error) {
        log.error(
            `写入当前文档失败，ID=${file.id}`,
            error,
        );
        throw error;
    }
}

// 文件编号与内容统一由 Work 持有，关闭时释放编号对应的保存位置。
const content = Work.register<unknown>({
    create,
    open,
    save,
    close,
});

// 启动时指定一次文件格式，并返回与该格式匹配的内容访问接口。
function registerFormat<T>(fileFormat: FileFormat<T>) {
    if (started || format) {
        const message = "文件格式只能在首次新建或打开文件前注册一次";
        log.error(message);
        throw new Error(message);
    }
    format = fileFormat as FileFormat<unknown>;
    log.info("文件格式注册完成");
    return content as ReturnType<typeof Work.register<T>>;
}

// 公开文件内容的读写和订阅能力，文档操作沿用 Work 的统一入口。
export const SpaceFile = {
    registerFormat,
    read: content.read,
    update: content.update,
    useDocument: content.useDocument,
    subscribe: content.subscribe,
};
