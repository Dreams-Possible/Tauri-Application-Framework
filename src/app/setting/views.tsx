// 设置窗口通过各模块的公开接口调整语言、主题和欢迎页启动偏好。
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
import {
    setShowStartupEditor,
    useShowStartupEditor,
} from "../help/preferences";

import "./setting.css";

const log = Log.forModule("settings");

// 直接显示各模块的当前配置，选项变更由所属模块保存。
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
    const showStartupEditor = useShowStartupEditor();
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

    // 欢迎页偏好由帮助应用保存，切换时不改变当前标签。
    async function handleStartupChange(event: ChangeEvent<HTMLInputElement>) {
        try {
            await setShowStartupEditor(event.currentTarget.checked);
        } catch (error) {
            log.error(
                "切换欢迎页启动偏好失败",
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
            <label htmlFor="setting-show-welcome">{translate("setting.startup")}</label>
            <label className="setting-startup">
                <input
                    id="setting-show-welcome"
                    type="checkbox"
                    checked={showStartupEditor}
                    onChange={handleStartupChange}
                />
                {translate("setting.showWelcome")}
            </label>
        </section>
    );
}
