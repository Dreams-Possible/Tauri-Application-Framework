// 应用入口负责初始化语言和主题，并组装工作区。
import { I18nProvider, initializeLanguage } from "./framework/i18n";
import { ThemeProvider, initializeTheme } from "./framework/theme";
import { Workspace } from "./workspace";
import "./app/test-program";
import "./app/test-program-2";
import "./App.css";

// 首次渲染前恢复用户设置，避免先显示默认语言和主题。
const language = await initializeLanguage();
const theme = await initializeTheme();

// 将业务注册的条目放入统一工作区，形成应用的主窗口内容。
function App() {
    return (
        <I18nProvider initialLanguage={language}>
            <ThemeProvider initialTheme={theme}>
                <Workspace />
            </ThemeProvider>
        </I18nProvider>
    );
}

export default App;
