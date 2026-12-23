// 帮助应用注册自己的菜单和欢迎编辑器，不占用活动栏。
import { getVersion } from "../../base/version";
import { Dialog } from "../../framework/dialog";
import { registerTranslations } from "../../framework/i18n";
import {
    Editor,
    registerMenu,
    type Translate,
} from "../../workspace";

import {
    getShowStartupEditor,
    initializeHelp,
} from "./preferences";
import { Welcome } from "./Welcome";

// 菜单入口和启动入口指向同一个编辑器。
const welcomeId = "help.welcome";

// 帮助菜单、欢迎页和关于弹窗共用当前界面语言。
registerTranslations({
    "zh-CN": {
        "help.title": "帮助(H)",
        "help.about": "关于",
        "help.version": "版本",
        "help.welcome": "欢迎",
        "help.welcome.start": "启动",
        "help.welcome.create": "新建文件",
        "help.welcome.open": "打开文件",
        "help.welcome.recent": "最近打开",
        "help.welcome.empty": "暂无最近打开的文件",
        "help.welcome.remove": "从最近列表中移除",
        "help.welcome.clear": "清空记录",
    },
    "en-US": {
        "help.title": "Help",
        "help.about": "About",
        "help.version": "Version",
        "help.welcome": "Welcome",
        "help.welcome.start": "Start",
        "help.welcome.create": "New File",
        "help.welcome.open": "Open File",
        "help.welcome.recent": "Recent",
        "help.welcome.empty": "No recent files",
        "help.welcome.remove": "Remove from recent files",
        "help.welcome.clear": "Clear history",
    },
});

// 菜单和启动流程都可以直接打开欢迎页，已有标签时仅切换到该标签。
function openWelcome() {
    Editor.open(welcomeId);
}

// 通过现有系统信息框显示应用名称和版本，保持当前文档和标签不变。
function showAbout(translate: Translate) {
    return Dialog.info(`${document.title}\n${translate("help.version")} ${getVersion()}`);
}

Editor.register({
    id: welcomeId,
    view: <Welcome />,
});

registerMenu({
    title: "help.title",
    items: [
        {
            content: welcomeId,
            onClick: openWelcome,
        },
        {
            content: "help.about",
            onClick: showAbout,
        },
    ],
});

// 帮助模块自行恢复启动偏好，手动打开欢迎页不受开关影响。
export async function openWelcomeOnStartup(): Promise<void> {
    await initializeHelp();
    if (getShowStartupEditor()) {
        openWelcome();
    }
}
