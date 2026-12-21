// 工作区负责开关文件，打开时解码一次，保存时才将最新内容编码为字节。
import { Work } from "../framework/work";
import type { WorkDocument } from "../framework/work";
import { documents } from "../platform";

// 同一份格式规则负责文件字节与内存内容之间的双向转换。
export interface FileCodec<T> {
    decode: (bytes: number[]) => T;
    encode: (data: T) => number[];
}

// 首次请求打开文件时固定格式，避免读取与保存使用不同的转换规则。
let codec: FileCodec<unknown> | undefined;
let started = false;

// 取消选择时不更换文件，解析失败时释放新分配的文件编号。
async function open() {
    started = true;
    const file = await documents.open();
    if (!file) {
        return null;
    }

    let data: unknown = file.bytes;
    if (codec) {
        try {
            data = codec.decode(file.bytes);
        } catch (error) {
            await documents.close(file.id);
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
        bytes = codec.encode(file.data);
    } else {
        // 未指定格式时，内存中直接保留打开文件时的字节数组。
        if (!Array.isArray(file.data)) {
            throw new Error("工作区文件内容必须是字节数组");
        }
        bytes = file.data;
    }
    const name = await documents.save(
        file.id,
        bytes,
        false,
    );
    if (name === null) {
        throw new Error("文件未保存");
    }
    return name;
}

// 文件编号与内容统一由 Work 持有，关闭时释放编号对应的保存位置。
const content = Work.register<unknown>({
    open,
    save,
    close: documents.close,
});

// 启动时指定一次文件格式，并返回与该格式匹配的内容访问接口。
function registerCodec<T>(format: FileCodec<T>) {
    if (started || codec) {
        throw new Error("文件格式只能在首次打开文件前注册一次");
    }
    codec = format as FileCodec<unknown>;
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
