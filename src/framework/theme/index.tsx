// 提供内置明暗主题的统一切换入口，并让上层界面共享当前主题状态。
import {
    createContext,
    useContext,
    useLayoutEffect,
    useState,
} from "react";
import type { ReactNode } from "react";
import { Config } from "../../base/config";
import { Log } from "../../base/log";
import defaultConfig from "./config.json";
import "./theme.css";

const log = Log.forModule("theme");

// 界面当前可以选择的内置主题。
export type Theme = "light" | "dark";

// 集中声明当前可用的主题，新增主题时只需要扩展框架清单和对应样式。
const themeOptions: Record<Theme, true> = {
    light: true,
    dark: true,
};

// 检查配置或界面输入是否属于框架当前支持的主题。
export function isTheme(value: unknown): value is Theme {
    return typeof value === "string"
        && Object.prototype.hasOwnProperty.call(themeOptions, value);
}

// 从框架主题清单生成选项，设置界面不需要硬编码主题名称。
export function getThemes(): Theme[] {
    return Object.keys(themeOptions).filter(isTheme);
}

// 启动时恢复用户选择的主题，配置不可用时仍可用默认主题进入工作区。
export async function initializeTheme(): Promise<Theme> {
    let theme: Theme = "light";
    try {
        const result = await Config.initialize(
            "theme",
            defaultConfig,
        );
        if (result.status === "created") {
            log.info("首次创建主题配置");
        } else if (result.status === "restored") {
            log.warn(
                `主题配置无效，已备份为 ${result.backupName} 并恢复默认设置`,
                result.reason,
            );
        }

        const configured = await Config.readValue(
            "theme",
            "theme",
        );
        if (isTheme(configured)) {
            theme = configured;
        } else {
            log.warn(`不支持的主题设置，已回退到 ${theme}`);
        }
    } catch (error) {
        log.error(
            `恢复主题配置失败，使用默认值 ${theme}`,
            error,
        );
    }

    log.info(`主题初始化完成：${theme}`);
    return theme;
}

// Provider 向界面公开的主题状态和切换操作。
interface ThemeContextValue {
    theme: Theme;
    setTheme: (theme: Theme) => Promise<void>;
}

// Provider 接收初始主题，并允许上层监听用户切换。
interface ThemeProviderProps {
    initialTheme: Theme;
    onThemeChange?: (theme: Theme) => void;
    children: ReactNode;
}

// 提供组件间共享主题状态的通道，未挂载 Provider 时保持为空。
const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

// 维护当前界面主题，在主题变化时更新页面标记并保存用户选择。
export function ThemeProvider(props: ThemeProviderProps) {
    const [theme, setTheme] = useState<Theme>(props.initialTheme);

    // 在浏览器绘制界面前应用主题颜色，避免深色界面短暂显示浅色。
    useLayoutEffect(() => {
        document.documentElement.dataset.theme = theme;
    }, [theme]);

    // 切换界面主题并通知上层，再保存用户选择。
    async function updateTheme(nextTheme: Theme): Promise<void> {
        setTheme(nextTheme);
        log.info(`切换主题：${theme} → ${nextTheme}`);

        if (props.onThemeChange) {
            props.onThemeChange(nextTheme);
        }

        // 保存用户选择的主题，写入失败时保留当前界面主题并记录错误。
        try {
            await Config.writeValue(
                "theme",
                "theme",
                nextTheme,
            );
            log.info(`主题配置保存成功：${nextTheme}`);
        } catch (error) {
            log.error(
                "保存主题配置失败",
                error,
            );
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
        const message = "useTheme 必须在 ThemeProvider 内使用";
        log.error(message);
        throw new Error(message);
    }

    return context;
}
