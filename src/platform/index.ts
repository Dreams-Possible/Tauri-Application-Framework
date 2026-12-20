// 汇总桌面窗口控制、系统弹窗、应用数据读写和文档操作，供界面和业务模块使用。
export * as appWindow from "./window";
export * as data from "./data";
export * as dialogs from "./dialog";
export * as documents from "./document";

// 提供打开文档后界面可用的编号、文件名和内容类型。
export type { OpenedDocument } from "./document";
