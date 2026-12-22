// 供界面新建、打开、保存和关闭文档。
import { invoke } from "@tauri-apps/api/core";

// 打开文档后，界面用编号保存或关闭文档，用文件名显示标题，并取得文件内容。
export interface OpenedDocument {
    id: number;
    name: string;
    bytes: number[];
}

// 打开文档时依次收到编号、文件名和文件内容。
type OpenedDocumentTuple = [id: number, name: string, bytes: number[]];

// 为未指定保存位置的新文档申请编号，首次保存时再创建磁盘文件。
export function create(): Promise<number> {
    return invoke<number>("document_create");
}

// 让用户选择要打开的文档，取消时返回 null。
export async function open(): Promise<OpenedDocument | null> {
    const result = await invoke<OpenedDocumentTuple | null>("document_open");
    if (result === null) {
        return null;
    }
    return {
        id: result[0],
        name: result[1],
        bytes: result[2],
    };
}

// 首次保存和另存为时由后端询问保存位置，成功返回文件名，取消返回 null。
export function save(
    id: number,
    bytes: number[],
    saveAs: boolean,
): Promise<string | null> {
    return invoke<string | null>(
        "document_save",
        {
            id,
            document: bytes,
            saveAs,
        },
    );
}

// 关闭指定文档，清除它的保存位置。
export function close(id: number): Promise<void> {
    return invoke<void>("document_close", { id });
}
