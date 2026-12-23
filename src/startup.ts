// 业务模块注册前启动会话日志，捕获初始化和运行期间漏到窗口的异常。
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

window.addEventListener(
    "error",
    handleError,
);
window.addEventListener(
    "unhandledrejection",
    handleRejection,
);

// 开发时热更新入口模块，避免同一个异常被旧监听器重复处理。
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
    });
}

appLog.info(`开始启动 ${document.title} v${getVersion()}`);
