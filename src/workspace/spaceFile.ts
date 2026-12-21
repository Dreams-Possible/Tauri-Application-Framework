// 工作区负责开关文件，打开时解码一次，保存时才将最新内容编码为字节。
import { Log } from "../base/log";
import { Work } from "../framework/work";
import type { WorkDocument } from "../framework/work";
import {
    documents,
    type OpenedDocument,
} from "../platform";

const log = Log.forModule("spaceFile");

// 同一份格式规则负责文件字节与内存内容之间的双向转换。
export interface FileCodec<T> {
    decode: (bytes: number[]) => T;
    encode: (data: T) => number[];
}

// 首次请求打开文件时固定格式，避免读取与保存使用不同的转换规则。
let codec: FileCodec<unknown> | undefined;
let started = false;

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

// 取消选择时不更换文件，解析失败时释放新分配的文件编号。
async function open() {
    started = true;
    let file: OpenedDocument | null;
    try {
        file = await documents.open();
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
    if (codec) {
        try {
            data = codec.decode(file.bytes);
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
        data,
    };
}

// 所有保存请求都经过同一处转换，编码失败时不会写入磁盘。
async function save(file: WorkDocument<unknown>) {
    let bytes: number[];
    if (codec) {
        try {
            bytes = codec.encode(file.data);
        } catch (error) {
            log.error(
                `编码当前文档失败，ID=${file.id}`,
                error,
            );
            throw error;
        }
    } else {
        // 未指定格式时，内存中直接保留打开文件时的字节数组。
        if (!Array.isArray(file.data)) {
            log.error("未注册编解码器且文档内容不是字节数组");
            throw new Error("工作区文件内容必须是字节数组");
        }
        bytes = file.data;
    }
    let name: string | null;
    try {
        name = await documents.save(
            file.id,
            bytes,
            false,
        );
    } catch (error) {
        log.error(
            `写入当前文档失败，ID=${file.id}`,
            error,
        );
        throw error;
    }
    if (name === null) {
        // 普通保存使用原路径，成功后必须返回文件名。
        log.error("保存后未收到文件名");
        throw new Error("文件未保存");
    }
    return name;
}

// 文件编号与内容统一由 Work 持有，关闭时释放编号对应的保存位置。
const content = Work.register<unknown>({
    open,
    save,
    close,
});

// 启动时指定一次文件格式，并返回与该格式匹配的内容访问接口。
function registerCodec<T>(format: FileCodec<T>) {
    if (started || codec) {
        log.error("文档编解码器重复注册或注册晚于首次打开");
        throw new Error("文件格式只能在首次打开文件前注册一次");
    }
    codec = format as FileCodec<unknown>;
    log.info("文档编解码器注册完成");
    return content as ReturnType<typeof Work.register<T>>;
}

// 公开文件内容的读写和订阅能力，文件开关和保存沿用 Work 的统一入口。
export const SpaceFile = {
    registerCodec,
    read: content.read,
    update: content.update,
    useDocument: content.useDocument,
    subscribe: content.subscribe,
};
