// 供界面新建、打开、保存和关闭文档。
import { invoke } from "@tauri-apps/api/core";

// 打开和保存共用后端提供的文件名与完整路径，保留系统原有的路径格式。
export type DocumentLocation = {
    readonly name: string;
    readonly path: string;
};

// 打开文档时另有文件内容及编号，后续保存和关闭仍使用编号。
export interface OpenedDocument extends DocumentLocation {
    id: number;
    bytes: number[];
}

// 打开命令依次返回编号、文件名、完整路径和文件字节。
type OpenedDocumentTuple = [
    id: number,
    name: string,
    path: string,
    bytes: number[],
];

// 保存命令只返回写入成功后的文件名和完整路径。
type SavedDocumentTuple = [
    name: string,
    path: string,
];

// 为未指定保存位置的新文档申请编号，首次保存时再创建磁盘文件。
export function create(): Promise<number> {
    return invoke<number>("document_create");
}

// 有记录时按原始路径打开，未指定路径时由系统选择，取消返回 null。
export async function open(path: string | null = null): Promise<OpenedDocument | null> {
    const result = await invoke<OpenedDocumentTuple | null>(
        "document_open",
        { path },
    );
    if (result === null) {
        return null;
    }
    return {
        id: result[0],
        name: result[1],
        path: result[2],
        bytes: result[3],
    };
}

// 首次保存和另存为由后端询问保存位置，成功返回实际位置，取消返回 null。
export async function save(
    id: number,
    bytes: number[],
    saveAs: boolean,
): Promise<DocumentLocation | null> {
    const result = await invoke<SavedDocumentTuple | null>(
        "document_save",
        {
            id,
            document: bytes,
            saveAs,
        },
    );
    if (result === null) {
        return null;
    }
    return {
        name: result[0],
        path: result[1],
    };
}

// 关闭指定文档，清除它的保存位置。
export function close(id: number): Promise<void> {
    return invoke<void>("document_close", { id });
}
