// 设置窗口通过框架公开接口读取选项并切换语言和主题。
import type {
    ChangeEvent,
    ReactNode,
} from "react";
import {
    getLanguages,
    isLanguage,
    useI18n,
} from "../../framework/i18n";
import {
    getThemes,
    isTheme,
    useTheme,
} from "../../framework/theme";
import "./setting.css";

// 显示当前语言和主题，并把用户选择交给框架完成更新与持久化。
export function SettingView() {
    const {
        language,
        setLanguage,
        translate,
    } = useI18n();
    const {
        theme,
        setTheme,
    } = useTheme();
    const languages = getLanguages();
    const themes = getThemes();

    // 只接受框架当前支持的语言，忽略无效的下拉框值。
    function handleLanguageChange(event: ChangeEvent<HTMLSelectElement>): void {
        const nextLanguage = event.target.value;
        if (isLanguage(nextLanguage)) {
            void setLanguage(nextLanguage);
        }
    }

    // 只接受框架当前支持的主题，忽略无效的下拉框值。
    function handleThemeChange(event: ChangeEvent<HTMLSelectElement>): void {
        const nextTheme = event.target.value;
        if (isTheme(nextTheme)) {
            void setTheme(nextTheme);
        }
    }

    // 两种下拉框共用同一渲染规则，选项直接来自框架返回值。
    function renderOption(option: string): ReactNode {
        return (
            <option
                key={option}
                value={option}
            >
                {option}
            </option>
        );
    }

    return (
        <section className="setting-view">
            <label htmlFor="setting-language">{translate("setting.language")}</label>
            <select
                id="setting-language"
                value={language}
                onChange={handleLanguageChange}
            >
                {languages.map(renderOption)}
            </select>
            <label htmlFor="setting-theme">{translate("setting.theme")}</label>
            <select
                id="setting-theme"
                value={theme}
                onChange={handleThemeChange}
            >
                {themes.map(renderOption)}
            </select>
        </section>
    );
}
