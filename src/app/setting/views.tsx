// 设置窗口通过框架公开接口读取选项并切换语言和主题。
import type {
    ChangeEvent,
    ReactNode,
} from "react";
import { Log } from "../../base/log";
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

const log = Log.forModule("settings");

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

    // 记录用户发起的语言切换，遇到不支持的选项时保留当前语言。
    async function handleLanguageChange(event: ChangeEvent<HTMLSelectElement>): Promise<void> {
        const nextLanguage = event.target.value;
        if (!isLanguage(nextLanguage)) {
            log.warn("忽略不支持的语言选项");
            return;
        }
        log.info(`请求切换语言至 ${nextLanguage}`);
        try {
            await setLanguage(nextLanguage);
        } catch (error) {
            log.error(
                "切换语言失败",
                error,
            );
        }
    }

    // 记录用户发起的主题切换，遇到不支持的选项时保留当前主题。
    async function handleThemeChange(event: ChangeEvent<HTMLSelectElement>): Promise<void> {
        const nextTheme = event.target.value;
        if (!isTheme(nextTheme)) {
            log.warn("忽略不支持的主题选项");
            return;
        }
        log.info(`请求切换主题至 ${nextTheme}`);
        try {
            await setTheme(nextTheme);
        } catch (error) {
            log.error(
                "切换主题失败",
                error,
            );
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
