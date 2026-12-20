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

// 打开其他文件和关闭当前文件共用相同的保存选择。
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
    operation: "open" | "save" | "close",
    translate: Translate,
): Promise<void> {
    try {
        if (error instanceof WorkError) {
            if (error.code !== "busy") {
                await Dialog.warning(translate(`workspace.file.${error.code}`));
            }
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
        Log.error(`${title}：${reason}`);
        await Dialog.error(`${title}\n${reason}`);
    } catch (dialogError) {
        // 弹窗本身不可用时避免递归弹窗。
        Log.error(String(dialogError));
    }
}

// 选择新文件前先处理原文件的修改。
export async function openFile(translate: Translate) {
    try {
        await Work.open(resolveChanges(translate));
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
        await Work.save();
    } catch (error) {
        await reportFileError(
            error,
            "save",
            translate,
        );
    }
}

// 仅当文件已关闭或当前没有文件时才允许工作区退出。
export async function closeFile(translate: Translate): Promise<boolean> {
    try {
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
