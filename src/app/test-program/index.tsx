// 测试程序只保留一个顶部活动入口，用于验证应用可以接入工作区。
import { FlaskConical } from "lucide-react";
import {
    registerTranslations,
    useI18n,
} from "../../framework/i18n";
import { registerTopActivity } from "../../workspace";
import "./test-program.css";

// 注册测试占位界面需要的中英文文本。
registerTranslations({
    "zh-CN": {
        "test-program": "测试程序",
        "test-program.message": "这是一个最小应用占位。",
    },
    "en-US": {
        "test-program": "Test Program",
        "test-program.message": "This is a minimal app placeholder.",
    },
});

// 显示测试程序的占位内容，不包含编辑器、状态栏或设置操作。
function TestProgramSidebar() {
    const { translate } = useI18n();

    return (
        <section className="test-program-sidebar">
            <h2>{translate("test-program")}</h2>
            <p>{translate("test-program.message")}</p>
        </section>
    );
}

// 将唯一的测试入口及其占位面板注册到顶部活动栏。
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
