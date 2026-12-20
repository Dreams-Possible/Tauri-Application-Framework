// 向工作区和业务应用提供统一的异步弹窗入口。
import { Log } from "../../base/log";
import { dialogs } from "../../platform";

// 日志查看器按行解析记录，将多行弹窗正文折叠为一条信息日志。
function logDialog(
    kind: string,
    message: string,
) {
    const text = message.replace(
        /[\r\n]+/g,
        " ",
    );
    Log.info(`请求${kind}弹窗：${text}`);
}

// 展示普通信息。
function info(message: string) {
    logDialog(
        "信息",
        message,
    );
    return dialogs.message(
        message,
        "info",
    );
}

// 提醒用户当前尚不满足操作条件。
function warning(message: string) {
    logDialog(
        "警告",
        message,
    );
    return dialogs.message(
        message,
        "warning",
    );
}

// 展示操作失败的原因。
function error(message: string) {
    logDialog(
        "错误",
        message,
    );
    return dialogs.message(
        message,
        "error",
    );
}

// 记录确认请求，保留系统返回的确认结果。
function confirm(message: string) {
    logDialog(
        "确认",
        message,
    );
    return dialogs.confirm(message);
}

// 在等待用户选择前记录提示内容，按钮与返回值保持原样。
function choice(
    message: string,
    labels: dialogs.ChoiceLabels,
) {
    logDialog(
        "选择",
        message,
    );
    return dialogs.choice(
        message,
        labels,
    );
}

// 调用方等待确认或三选一的结果，再决定是否执行后续操作。
export const Dialog = {
    info,
    warning,
    error,
    confirm,
    choice,
};
