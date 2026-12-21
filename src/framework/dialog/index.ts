// 统一记录弹窗请求和用户选择。正文可能含文件名或业务内容，日志只标明弹窗类型。
import { Log } from "../../base/log";
import { dialogs } from "../../platform";

const log = Log.forModule("dialog");

// 失败时向调用方保留原始异常，由发起操作的模块继续补充上下文。
async function request<T>(
    kind: string,
    show: () => Promise<T>,
): Promise<T> {
    log.info(`请求${kind}弹窗`);
    try {
        return await show();
    } catch (reason) {
        log.error(
            `显示${kind}弹窗失败`,
            reason,
        );
        throw reason;
    }
}

// 创建单按钮提示，按类型记录请求，显示失败时保留异常。
function createMessage(
    name: string,
    kind: "info" | "warning" | "error",
) {
    // 正文只交给系统显示。
    return function message(text: string) {
        return request(
            name,
            // 等待用户关闭系统消息框。
            function showMessage() {
                return dialogs.message(
                    text,
                    kind,
                );
            },
        );
    };
}

// 只有系统明确返回确定，业务操作才可以继续。
async function confirm(text: string): Promise<boolean> {
    const result = await request(
        "确认",
        // 返回系统对确认请求的答复。
        function ask() {
            return dialogs.confirm(text);
        },
    );
    if (result === undefined) {
        log.warn("确认弹窗返回未知结果，按取消处理");
        return false;
    }
    if (result) {
        log.info("用户确认操作");
    } else {
        log.info("用户取消操作");
    }
    return result;
}

// 记录所选按钮的语义，未知结果与关闭弹窗都不会放行操作。
async function choice(
    text: string,
    labels: dialogs.ChoiceLabels,
) {
    const result = await request(
        "选择",
        // 按业务指定的按钮文案询问用户。
        function ask() {
            return dialogs.choice(
                text,
                labels,
            );
        },
    );
    if (result === undefined) {
        log.warn("选择弹窗返回未知结果，按取消处理");
        return "cancel";
    }
    log.info(`选择弹窗结果：${result}`);
    return result;
}

// 调用方等待确认或三选一的结果，再决定是否执行后续操作。
export const Dialog = {
    info: createMessage(
        "信息",
        "info",
    ),
    warning: createMessage(
        "警告",
        "warning",
    ),
    error: createMessage(
        "错误",
        "error",
    ),
    confirm,
    choice,
};
