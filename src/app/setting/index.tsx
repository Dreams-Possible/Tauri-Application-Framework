// 设置应用只提供框架能力的操作界面，不维护自己的配置文件。
import { Settings } from "lucide-react";
import { registerTranslations } from "../../framework/i18n";
import {
    registerBottomActivity,
    registerFrontWindow,
} from "../../workspace";
import type { BottomActivityMenuControls } from "../../workspace";
import { SettingView } from "./views";

// 注册设置入口、窗口标题和字段名称的中英文文本。
registerTranslations({
    "zh-CN": {
        "setting": "设置",
        "setting.language": "语言",
        "setting.theme": "主题",
    },
    "en-US": {
        "setting": "Settings",
        "setting.language": "Language",
        "setting.theme": "Theme",
    },
});

// 通过底部菜单打开唯一的设置前置窗口。
function openSetting(controls: BottomActivityMenuControls): void {
    controls.openFrontWindow("setting");
}

// 在底部活动栏注册设置入口，菜单只提供设置窗口一项操作。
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
    ],
});

// 注册设置窗口内容，默认保持关闭，等待底部菜单主动唤起。
registerFrontWindow({
    id: "setting",
    view: <SettingView />,
});
