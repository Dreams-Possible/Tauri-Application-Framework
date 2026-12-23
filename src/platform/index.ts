// 汇总桌面窗口控制、系统弹窗、应用数据读写和文档操作，供界面和业务模块使用。
export * as appWindow from "./window";
export * as data from "./data";
export * as dialogs from "./dialog";
export * as documents from "./document";

// 提供文档位置和打开结果类型，底层命令的返回顺序由平台层处理。
export type {
    DocumentLocation,
    OpenedDocument,
} from "./document";
