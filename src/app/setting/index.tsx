// 设置应用只提供框架能力的操作界面，不维护自己的配置文件。
import { Settings } from "lucide-react";
import { registerTranslations } from "../../framework/i18n";
import {
    registerBottomActivity,
    registerFrontWindow,
} from "../../workspace";
import type { BottomActivityMenuControls } from "../../workspace";
import { DataManagementView } from "./data-management";
import { LogViewerView } from "./log-viewer";
import { SettingView } from "./views";

// 注册设置入口、窗口标题和字段名称的中英文文本。
registerTranslations({
    "zh-CN": {
        "setting": "设置",
        "setting.language": "语言",
        "setting.theme": "主题",
        "setting.data": "数据管理",
        "setting.data.root": "应用数据",
        "setting.data.configs": "配置目录",
        "setting.data.logs": "日志目录",
        "setting.data.parent": "返回上级",
        "setting.data.open": "打开",
        "setting.data.delete": "删除",
        "setting.data.deleteConfirmation": "确认删除选中的文件或文件夹？文件夹中的内容也会一起删除。",
        "setting.data.loading": "正在读取目录……",
        "setting.data.empty": "当前目录为空",
        "setting.logs": "日志查看",
        "setting.logs.file": "日志文件",
        "setting.logs.refresh": "刷新",
        "setting.logs.delete": "删除",
        "setting.logs.deleteConfirmation": "确认删除选中的日志文件？",
        "setting.logs.loading": "正在读取日志……",
        "setting.logs.noFiles": "暂无日志文件",
        "setting.logs.empty": "当前日志文件为空",
        "setting.logs.level": "等级",
        "setting.logs.time": "时间",
        "setting.logs.message": "内容",
    },
    "en-US": {
        "setting": "Settings",
        "setting.language": "Language",
        "setting.theme": "Theme",
        "setting.data": "Data management",
        "setting.data.root": "Application data",
        "setting.data.configs": "Configuration directory",
        "setting.data.logs": "Log directory",
        "setting.data.parent": "Go up",
        "setting.data.open": "Open",
        "setting.data.delete": "Delete",
        "setting.data.deleteConfirmation": "Delete the selected file or folder? Folder contents will also be deleted.",
        "setting.data.loading": "Loading directory…",
        "setting.data.empty": "This directory is empty",
        "setting.logs": "Log viewer",
        "setting.logs.file": "Log file",
        "setting.logs.refresh": "Refresh",
        "setting.logs.delete": "Delete",
        "setting.logs.deleteConfirmation": "Delete the selected log file?",
        "setting.logs.loading": "Loading log…",
        "setting.logs.noFiles": "No log files",
        "setting.logs.empty": "This log file is empty",
        "setting.logs.level": "Level",
        "setting.logs.time": "Time",
        "setting.logs.message": "Message",
    },
});

// 通过底部菜单打开唯一的设置前置窗口。
function openSetting(controls: BottomActivityMenuControls): void {
    controls.openFrontWindow("setting");
}

// 通过底部菜单打开应用数据管理窗口。
function openDataManagement(controls: BottomActivityMenuControls): void {
    controls.openFrontWindow("setting.data");
}

// 通过底部菜单直接打开预定义日志目录的查看窗口。
function openLogViewer(controls: BottomActivityMenuControls): void {
    controls.openFrontWindow("setting.logs");
}

// 在底部活动栏注册设置入口，分别提供设置、数据管理和日志查看操作。
registerBottomActivity({
    id: "setting",
    icon: (
        <Settings
            size={20}
            aria-hidden={true}
        />
    ),
    items: [
        {
            id: "setting",
            onClick: openSetting,
        },
        {
            id: "setting.data",
            onClick: openDataManagement,
        },
        {
            id: "setting.logs",
            onClick: openLogViewer,
        },
    ],
});

// 注册设置窗口内容，默认保持关闭，等待底部菜单主动唤起。
registerFrontWindow({
    id: "setting",
    view: <SettingView />,
});

// 注册数据管理窗口，只有用户主动选择菜单项时才读取和显示目录。
registerFrontWindow({
    id: "setting.data",
    view: <DataManagementView />,
});

// 注册日志查看窗口，打开时默认显示按时间排序后的第一份日志。
registerFrontWindow({
    id: "setting.logs",
    view: <LogViewerView />,
});
