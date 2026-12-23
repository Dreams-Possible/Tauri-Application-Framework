// 工作区文件操作负责询问保存意愿，并向用户解释文件操作失败的原因。
import { Log } from "../base/log";
import { Dialog } from "../framework/dialog";
import {
    Work,
    WorkError,
    WorkStepError,
    type ResolveChanges,
} from "../framework/work";

import type { Translate } from "./messages";

const log = Log.forModule("fileActions");

// 菜单、应用视图与键盘绑定共用同一份快捷键定义。
export const fileShortcuts = {
    create: "Ctrl+N",
    open: "Ctrl+O",
    save: "Ctrl+S",
    saveAs: "Ctrl+Shift+S",
};

// 新建、打开和关闭文件时共用相同的保存选择。
function resolveChanges(translate: Translate): ResolveChanges {
    // 在确认时使用当前文件名，关闭弹窗等同于取消。
    return async function askToSave(name) {
        const message = translate("workspace.file.prompt").replace(
            "{name}",
            // 按原样插入文件名中的特殊字符，例如 $&。
            function insertName() {
                return name;
            },
        );
        const choice = await Dialog.choice(
            message,
            {
                primary: translate("workspace.file.save"),
                secondary: translate("workspace.file.discard"),
                cancel: translate("workspace.file.cancel"),
            },
        );
        if (choice === "primary") {
            return "save";
        }
        if (choice === "secondary") {
            return "discard";
        }
        return "cancel";
    };
}

// 忽略重复操作，区分文件状态提醒和实际读写错误。
async function reportFileError(
    error: unknown,
    operation: "create" | "open" | "save" | "saveAs" | "close",
    translate: Translate,
): Promise<void> {
    try {
        if (error instanceof WorkError) {
            if (error.code === "busy") {
                log.warn("已有文件操作正在进行，已忽略重复请求");
                return;
            }
            if (error.code === "noFile") {
                log.warn("当前没有可保存的文件");
            } else {
                log.error(
                    "工作区未注册文件读写方式",
                    error,
                );
            }
            await Dialog.warning(translate(`workspace.file.${error.code}`));
            return;
        }
        // 保存和关闭也可能是切换文件的中间步骤，优先报告实际失败的步骤。
        let step = operation;
        let reason = String(error);
        if (error instanceof WorkStepError) {
            step = error.step;
            reason = error.message;
        }
        const title = translate(`workspace.file.${step}Failed`);
        log.error(
            title,
            error,
        );
        await Dialog.error(`${title}\n${reason}`);
    } catch (dialogError) {
        // 弹窗本身不可用时避免递归弹窗。
        log.error(
            "显示文件操作提示失败",
            dialogError,
        );
    }
}

// 用当前界面语言生成临时文件名，首次保存后显示实际文件名。
export async function createFile(translate: Translate) {
    try {
        log.info("请求新建文件");
        await Work.create(
            translate("workspace.file.untitled"),
            resolveChanges(translate),
        );
    } catch (error) {
        await reportFileError(
            error,
            "create",
            translate,
        );
    }
}

// 选择文件与重开最近文件共用保存确认和错误提示。
export async function openFile(
    translate: Translate,
    path: string | null = null,
) {
    try {
        log.info("请求打开文件");
        await Work.open(
            resolveChanges(translate),
            path,
        );
    } catch (error) {
        await reportFileError(
            error,
            "open",
            translate,
        );
    }
}

// 快捷键与菜单保存共用同一个入口。
export async function saveFile(translate: Translate) {
    try {
        log.info("请求保存文件");
        await Work.save();
    } catch (error) {
        await reportFileError(
            error,
            "save",
            translate,
        );
    }
}

// 从菜单或快捷键发起另存为，用户取消选择时保留原文档。
export async function saveFileAs(translate: Translate) {
    try {
        log.info("请求另存为");
        await Work.saveAs();
    } catch (error) {
        await reportFileError(
            error,
            "saveAs",
            translate,
        );
    }
}

// 仅当文件已关闭或当前没有文件时才允许工作区退出。
export async function closeFile(translate: Translate): Promise<boolean> {
    try {
        log.info("请求关闭文件");
        return await Work.close(resolveChanges(translate));
    } catch (error) {
        await reportFileError(
            error,
            "close",
            translate,
        );
        return false;
    }
}
