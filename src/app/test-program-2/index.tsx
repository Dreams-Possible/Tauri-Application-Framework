// 第二个测试程序验证多个活动入口和多个编辑器标签可以独立使用。
import {
    Bug,
    Settings,
} from "lucide-react";
import { Log } from "../../base/log";
import {
    registerTranslations,
    useI18n,
} from "../../framework/i18n";
import {
    registerTopActivity,
    registerBottomActivity,
    registerEditor,
    registerFrontWindow,
    registerStatus,
    useWorkspace,
} from "../../workspace";
import type { BottomActivityMenuControls } from "../../workspace";
import "./test-program-2.css";

// 注册第二个测试程序自身的中英文文本。
registerTranslations({
    "zh-CN": {
        "test-program-2": "测试程序二",
        "test-program-2.openEditor": "打开第二个测试编辑器",
        "test-program-2.openFrontWindow": "打开前置窗口",
        "test-program-2.openFrontWindowAgain": "再次打开前置窗口",
        "test-program-2.frontWindow": "测试程序二",
        "test-program-2.frontWindowMessage": "这是一个单例前置窗口。",
        "test-program-2.manage": "测试程序二菜单",
        "test-program-2.message": "第二个测试程序已打开。",
        "test-program-2.status": "两个测试程序已注册",
    },
    "en-US": {
        "test-program-2": "Test Program Two",
        "test-program-2.openEditor": "Open second test editor",
        "test-program-2.openFrontWindow": "Open front window",
        "test-program-2.openFrontWindowAgain": "Open front window again",
        "test-program-2.frontWindow": "Test Program Two",
        "test-program-2.frontWindowMessage": "This is a singleton front window.",
        "test-program-2.manage": "Test Program Two menu",
        "test-program-2.message": "The second test program is open.",
        "test-program-2.status": "Two test programs registered",
    },
});

// 第二个侧边面板提供编辑器和前置窗口的打开入口。
function TestProgram2Sidebar() {
    const { translate } = useI18n();
    const {
        openEditor,
        openFrontWindow,
    } = useWorkspace();

    // 打开第二个测试编辑器，不影响第一个程序的已打开标签。
    function openTestEditor(): void {
        openEditor("test-program-2");
    }

    // 主动唤起本程序注册的前置窗口。
    function openTestFrontWindow(): void {
        openFrontWindow("test-program-2.frontWindow");
    }

    return (
        <section className="test-program-2-sidebar">
            <h2>{translate("test-program-2")}</h2>
            <button
                type="button"
                className="test-program-2-button"
                onClick={openTestEditor}
            >
                {translate("test-program-2.openEditor")}
            </button>
            <button
                type="button"
                className="test-program-2-button"
                onClick={openTestFrontWindow}
            >
                {translate("test-program-2.openFrontWindow")}
            </button>
        </section>
    );
}

// 第二个测试编辑器提供独立于第一个程序的可见内容。
function TestProgram2Editor() {
    const { translate } = useI18n();

    return (
        <section className="test-program-2-editor">
            <h1>{translate("test-program-2")}</h1>
            <p>{translate("test-program-2.message")}</p>
        </section>
    );
}

// 测试程序只提供说明文字，标题和关闭按钮由工作区显示。
function TestProgram2FrontWindow() {
    const { translate } = useI18n();

    return (
        <section className="test-program-2-front-window">
            {translate("test-program-2.frontWindowMessage")}
        </section>
    );
}

// 第二个程序自行提供状态内容，工作区只负责统一显示。
function TestProgram2Status() {
    const { translate } = useI18n();

    return <>{translate("test-program-2.status")}</>;
}

// 点击第二个程序的状态时记录独立日志，验证对应回调已执行。
function handleStatusClick(): void {
    Log.info("点击了测试程序二状态");
}

// 通过菜单回调打开本程序的前置窗口，无需在注册阶段调用 React Hook。
function openFrontWindowFromMenu(controls: BottomActivityMenuControls): void {
    controls.openFrontWindow("test-program-2.frontWindow");
}

// 注册第二个活动入口和对应侧边面板。
registerTopActivity({
    id: "test-program-2",
    icon: (
        <Bug
            size={20}
            aria-hidden={true}
        />
    ),
    sidebar: <TestProgram2Sidebar />,
});

// 注册第二个可独立打开的编辑器。
registerEditor({
    id: "test-program-2",
    view: <TestProgram2Editor />,
});

// 在活动栏底部注册独立菜单，选项可以直接唤起本程序的前置窗口。
registerBottomActivity({
    id: "test-program-2.manage",
    icon: (
        <Settings
            size={20}
            aria-hidden={true}
        />
    ),
    items: [
        {
            id: "test-program-2.openFrontWindow",
            onClick: openFrontWindowFromMenu,
        },
        {
            id: "test-program-2.openFrontWindowAgain",
            onClick: openFrontWindowFromMenu,
        },
    ],
});

// 注册前置窗口内容，但保持默认关闭，等待侧边面板主动唤起。
registerFrontWindow({
    id: "test-program-2.frontWindow",
    view: <TestProgram2FrontWindow />,
});

// 在状态栏标记两个测试程序都已完成注册。
registerStatus({
    id: "test-program-2.status",
    view: <TestProgram2Status />,
    onClick: handleStatusClick,
});
