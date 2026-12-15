// 应用组合根只负责挂载全局语言、主题和工作区界面。
import { I18nProvider } from "./framework/i18n";
import { ThemeProvider } from "./framework/theme";
import { Workspace } from "./workspace";
import "./app/test-program";
import "./app/test-program-2";
import "./App.css";

// 将业务注册的条目放入统一工作区，形成应用的主窗口内容。
function App() {
    return (
        <I18nProvider initialLanguage="zh-CN">
            <ThemeProvider initialTheme="light">
                <Workspace />
            </ThemeProvider>
        </I18nProvider>
    );
}

export default App;
