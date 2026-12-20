// 通过已注册的 Tauri Dialog 插件显示系统消息框，集中处理原生按钮和返回值。
import { invoke } from "@tauri-apps/api/core";

// 对话框图标由操作系统绘制。
type MessageKind = "info" | "warning" | "error";

// 当前语言下的三个按钮标题，依次代表主要操作、备选操作和取消。
export interface ChoiceLabels {
    primary: string;
    secondary: string;
    cancel: string;
}

// Tauri 的自定义按钮返回按钮文字，系统关闭则返回 Cancel。
type NativeButtons = "Ok" | "OkCancel" | {
    YesNoCancelCustom: [
        string,
        string,
        string,
    ];
};

// 插件的 Rust 命令会将系统弹窗绑定到发起请求的窗口。
function show(
    message: string,
    kind: MessageKind,
    buttons: NativeButtons,
): Promise<string> {
    return invoke<string>(
        "plugin:dialog|message",
        {
            title: document.title,
            message,
            kind,
            buttons,
        },
    );
}

// 单按钮消息只需等待用户关闭。
export async function message(
    text: string,
    kind: MessageKind,
): Promise<void> {
    await show(
        text,
        kind,
        "Ok",
    );
}

// 只有用户明确点击确定时才返回 true。
export async function confirm(text: string): Promise<boolean> {
    const result = await show(
        text,
        "warning",
        "OkCancel",
    );
    return result === "Ok";
}

// 关闭按钮、Esc 和未知返回值一律作为取消处理。
export async function choice(
    text: string,
    labels: ChoiceLabels,
): Promise<"primary" | "secondary" | "cancel"> {
    const result = await show(
        text,
        "warning",
        {
            YesNoCancelCustom: [
                labels.primary,
                labels.secondary,
                labels.cancel,
            ],
        },
    );
    if (result === "Cancel" || result === labels.cancel) {
        return "cancel";
    }
    if (result === labels.primary) {
        return "primary";
    }
    if (result === labels.secondary) {
        return "secondary";
    }
    return "cancel";
}
