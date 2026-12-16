// 测试程序验证活动入口、编辑器、状态文本以及全局语言和主题的组合效果。
import { FlaskConical } from "lucide-react";
import { Log } from "../../base/log";
import {
    registerTranslations,
    useI18n,
} from "../../framework/i18n";
import { useTheme } from "../../framework/theme";
import {
    registerTopActivity,
    registerEditor,
    registerStatus,
    useWorkspace,
} from "../../workspace";
import "./test-program.css";

// 注册测试程序自身的中英文文本，键与工作区条目 id 保持一致。
registerTranslations({
    "zh-CN": {
        "test-program": "测试程序",
        "test-program.openEditor": "打开测试编辑器",
        "test-program.toggleLanguage": "切换为英文",
        "test-program.toggleTheme": "切换明暗主题",
        "test-program.message": "工作区已成功接入应用。",
        "test-program.status": "测试程序已就绪",
    },
    "en-US": {
        "test-program": "Test Program",
        "test-program.openEditor": "Open test editor",
        "test-program.toggleLanguage": "Switch to Chinese",
        "test-program.toggleTheme": "Toggle color theme",
        "test-program.message": "The workspace is connected to the app.",
        "test-program.status": "Test program ready",
    },
});

// 侧边面板提供编辑器入口以及全局语言、主题切换操作。
function TestProgramSidebar() {
    const {
        language,
        setLanguage,
        translate,
    } = useI18n();
    const {
        theme,
        setTheme,
    } = useTheme();
    const { openEditor } = useWorkspace();

    // 通过工作区公开 API 打开测试编辑器。
    function openTestEditor(): void {
        openEditor("test-program");
    }

    // 在两种内置语言之间切换，验证所有已注册文本同步更新。
    function toggleLanguage(): void {
        if (language === "zh-CN") {
            setLanguage("en-US");
            return;
        }

        setLanguage("zh-CN");
    }

    // 在明暗主题之间切换，验证工作区语义颜色同步更新。
    function toggleTheme(): void {
        if (theme === "light") {
            setTheme("dark");
            return;
        }

        setTheme("light");
    }

    return (
        <section className="test-program-sidebar">
            <h2>{translate("test-program")}</h2>
            <button
                type="button"
                className="test-program-button"
                onClick={openTestEditor}
            >
                {translate("test-program.openEditor")}
            </button>
            <button
                type="button"
                className="test-program-button"
                onClick={toggleLanguage}
            >
                {translate("test-program.toggleLanguage")}
            </button>
            <button
                type="button"
                className="test-program-button"
                onClick={toggleTheme}
            >
                {translate("test-program.toggleTheme")}
            </button>
        </section>
    );
}

// 测试编辑器只显示一条多语言消息，用于验证标签和视图区域。
function TestProgramEditor() {
    const { translate } = useI18n();

    return (
        <section className="test-program-editor">
            <h1>{translate("test-program")}</h1>
            <p>{translate("test-program.message")}</p>
        </section>
    );
}

// 状态内容由测试程序自己查询翻译，保持与工作区条目契约一致。
function TestProgramStatus() {
    const { translate } = useI18n();

    return <>{translate("test-program.status")}</>;
}

// 点击测试程序状态时记录一条日志，验证状态栏回调已执行。
function handleStatusClick(): void {
    Log.info("点击了测试程序状态");
}

// 将测试入口及其侧边面板注册到工作区。
registerTopActivity({
    id: "test-program",
    icon: (
        <FlaskConical
            size={20}
            aria-hidden={true}
        />
    ),
    sidebar: <TestProgramSidebar />,
});

// 将测试编辑器注册为可按相同 id 打开的视图。
registerEditor({
    id: "test-program",
    view: <TestProgramEditor />,
});

// 在状态栏显示测试程序的就绪状态。
registerStatus({
    id: "test-program.status",
    view: <TestProgramStatus />,
    onClick: handleStatusClick,
});
