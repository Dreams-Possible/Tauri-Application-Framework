// 浏览器入口只负责找到挂载节点并启动 React 应用。
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";

// 找不到模板挂载节点时直接报告启动错误，避免在不存在的节点上渲染。
const rootElement = document.getElementById("root");

if (!rootElement) {
    throw new Error("缺少 React 应用挂载节点：root");
}

ReactDOM.createRoot(rootElement).render(
    <React.StrictMode>
        <App />
    </React.StrictMode>,
);
