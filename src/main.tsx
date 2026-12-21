// 启动异常监听，在应用模块完成初始化后挂载 React 工作区。
import React from "react";
import ReactDOM from "react-dom/client";

// App 加载时会注册模块并恢复配置，须先安装异常监听。
import { appLog } from "./startup";
import App from "./App";

appLog.info("应用初始化完成，准备挂载工作区");

// 找不到模板挂载节点时直接报告启动错误，避免在不存在的节点上渲染。
const rootElement = document.getElementById("root");

if (!rootElement) {
    const error = new Error("缺少 React 应用挂载节点：root");
    appLog.error(
        "应用挂载失败",
        error,
    );
    throw error;
}

ReactDOM.createRoot(rootElement).render(
    <React.StrictMode>
        <App />
    </React.StrictMode>,
);
