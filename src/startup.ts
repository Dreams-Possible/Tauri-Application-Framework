// 业务模块注册前启动会话日志，监听全局异常和右键菜单事件。
import { Log } from "./base/log";
import { getVersion } from "./base/version";

// 应用启动和挂载共用一个日志来源。
export const appLog = Log.forModule("app");

// 记录没有被业务代码接住的同步异常，保留浏览器自己的错误处理。
function handleError(event: ErrorEvent) {
    // 只记录脚本名和位置，去掉可能带参数的完整地址。
    const file = event.filename.split(/[?#]/)[0].split("/").pop();
    appLog.error(
        `未捕获异常（${file ?? ""} 行 ${event.lineno}，列 ${event.colno}）`,
        event.error ?? event.message,
    );
}

// 记录没有被调用方处理的异步失败。
function handleRejection(event: PromiseRejectionEvent) {
    appLog.error(
        "未处理的异步异常",
        event.reason,
    );
}

// 业务组件可以自行处理右键，事件冒泡到窗口时只取消浏览器默认菜单。
function handleContextMenu(event: MouseEvent): void {
    event.preventDefault();
}

window.addEventListener(
    "error",
    handleError,
);
window.addEventListener(
    "unhandledrejection",
    handleRejection,
);
window.addEventListener(
    "contextmenu",
    handleContextMenu,
);

// 开发时热更新入口模块，移除旧的窗口监听器，避免重复处理事件。
if (import.meta.hot) {
    import.meta.hot.dispose(function removeListeners() {
        window.removeEventListener(
            "error",
            handleError,
        );
        window.removeEventListener(
            "unhandledrejection",
            handleRejection,
        );
        window.removeEventListener(
            "contextmenu",
            handleContextMenu,
        );
    });
}

appLog.info(`开始启动 ${document.title} v${getVersion()}`);
