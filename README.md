# Tauri Application Framework

基于 Tauri 2、React 和 TypeScript 的桌面应用框架。应用可以复用工作区、主题、语言设置和本地文件读写能力，自行定义业务界面与文档格式。

## 创建自己的应用

在 `src-tauri/tauri.conf.json` 中设置产品名、窗口标题和独立的应用标识。应用标识决定本地应用数据目录，多个应用共用同一标识时可能会读写彼此的配置和日志。

## 安装依赖

首次启动开发环境或构建安装包前，在项目根目录运行：

```bash
npm install
```

## 开发运行

```bash
npm run tauri dev
```

启动带桌面窗口的开发环境。

## 构建安装包

```bash
npm run tauri build
```

构建完成后，安装包位于 `src-tauri/target/release/bundle/`。

## 文档

项目设计文档见 [docs/](docs/README.md)。
