// 提供内置明暗主题的统一切换入口，并让上层界面共享当前主题状态。
import {
    createContext,
    useContext,
    useEffect,
    useState,
} from "react";
import type { ReactNode } from "react";
import "./theme.css";

// 界面当前可以选择的内置主题。
export type Theme = "light" | "dark";

// Provider 向界面公开的主题状态和切换操作。
interface ThemeContextValue {
    theme: Theme;
    setTheme: (theme: Theme) => void;
}

// Provider 接收初始主题，并允许上层在切换后保存用户选择。
interface ThemeProviderProps {
    initialTheme: Theme;
    onThemeChange?: (theme: Theme) => void;
    children: ReactNode;
}

// 提供组件间共享主题状态的通道，未挂载 Provider 时保持为空。
const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

// 维护当前界面主题，在主题变化时更新页面标记并通知上层保存选择。
export function ThemeProvider(props: ThemeProviderProps) {
    const [theme, setTheme] = useState<Theme>(props.initialTheme);

    useEffect(() => {
        document.documentElement.dataset.theme = theme;
    }, [theme]);

    // 切换界面使用的内置主题，并把新选择交给上层处理。
    function updateTheme(nextTheme: Theme): void {
        setTheme(nextTheme);

        if (props.onThemeChange) {
            props.onThemeChange(nextTheme);
        }
    }

    const controls: ThemeContextValue = {
        theme: theme,
        setTheme: updateTheme,
    };

    return (
        <ThemeContext.Provider value={controls}>
            {props.children}
        </ThemeContext.Provider>
    );
}

// 让界面读取当前主题，或切换到另一套内置主题。
export function useTheme(): ThemeContextValue {
    const context = useContext(ThemeContext);

    if (!context) {
        throw new Error("useTheme 必须在 ThemeProvider 内使用");
    }

    return context;
}
