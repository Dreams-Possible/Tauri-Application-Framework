// 集中保存各调用方注册的翻译文本，并向界面提供语言切换与文本查询能力。
import {
    createContext,
    useContext,
    useEffect,
    useState,
} from "react";
import type { ReactNode } from "react";
import { Config } from "../../base/config";
import { Log } from "../../base/log";
import defaultConfig from "./config.json";

const log = Log.forModule("i18n");

// 界面当前支持切换的语言。
export type Language = "zh-CN" | "en-US";

// 启动时恢复用户选择的语言，配置不可用时仍可用默认语言进入工作区。
export async function initializeLanguage(): Promise<Language> {
    let language: Language = "zh-CN";
    try {
        const result = await Config.initialize(
            "i18n",
            defaultConfig,
        );
        if (result.status === "created") {
            log.info("首次创建语言配置");
        } else if (result.status === "restored") {
            log.warn(
                `语言配置无效，已备份为 ${result.backupName} 并恢复默认设置`,
                result.reason,
            );
        }

        const configured = await Config.readValue(
            "i18n",
            "language",
        );
        if (isLanguage(configured)) {
            language = configured;
        } else {
            log.warn(`不支持的语言设置，已回退到 ${language}`);
        }
    } catch (error) {
        log.error(
            `恢复语言配置失败，使用默认值 ${language}`,
            error,
        );
    }

    log.info(`语言初始化完成：${language}`);
    return language;
}

// 按语言保存全局翻译键，注册过程不区分文本来自哪个业务。
const translationTables: Record<Language, Record<string, string>> = {
    "zh-CN": {},
    "en-US": {},
};

// 检查配置或界面输入是否对应当前已注册的语言。
export function isLanguage(value: unknown): value is Language {
    return typeof value === "string"
        && Object.prototype.hasOwnProperty.call(translationTables, value);
}

// 从当前翻译表生成可选语言，调用方不需要维护自己的选项副本。
export function getLanguages(): Language[] {
    return Object.keys(translationTables).filter(isLanguage);
}

// 调用方一次注册时需要同时提供的中英文文本。
export interface TranslationResource {
    "zh-CN": Record<string, string>;
    "en-US": Record<string, string>;
}

// Provider 向界面公开的语言状态和文本查询操作。
interface I18nContextValue {
    language: Language;
    setLanguage: (language: Language) => Promise<void>;
    translate: (key: string) => string;
}

// Provider 接收初始语言，并允许上层监听用户切换。
interface I18nProviderProps {
    initialLanguage: Language;
    onLanguageChange?: (language: Language) => void;
    children: ReactNode;
}

// 提供组件间共享语言状态的通道，未挂载 Provider 时保持为空。
const I18nContext = createContext<I18nContextValue | undefined>(undefined);

// 将一组中英文本加入全局翻译表；任何重复键都会使整组注册失败。
export function registerTranslations(resources: TranslationResource): void {
    const languages = getLanguages();

    // 完整检查后再写入，避免中途发现重复键而只注册了一部分文本。
    for (const language of languages) {
        const resource = resources[language];
        const registeredTable = translationTables[language];

        for (const key of Object.keys(resource)) {
            if (Object.prototype.hasOwnProperty.call(registeredTable, key)) {
                const message = `翻译键重复：${language}/${key}`;
                log.error(message);
                throw new Error(message);
            }
        }
    }

    for (const language of languages) {
        const resource = resources[language];
        const registeredTable = translationTables[language];

        for (const key of Object.keys(resource)) {
            registeredTable[key] = resource[key];
        }
    }
    log.info(`翻译资源注册完成，中文 ${Object.keys(resources["zh-CN"]).length} 项，英文 ${Object.keys(resources["en-US"]).length} 项`);
}

// 同一语言的同一缺失键只提醒一次，避免界面重复渲染产生重复警告。
const reportedFallbacks = new Set<string>();

// 维护当前界面语言，在语言变化时同步页面标记并保存用户选择。
export function I18nProvider(props: I18nProviderProps) {
    const [language, setLanguage] = useState<Language>(props.initialLanguage);

    useEffect(() => {
        document.documentElement.lang = language;
    }, [language]);

    // 切换界面语言并通知上层，再保存用户选择。
    async function updateLanguage(nextLanguage: Language): Promise<void> {
        setLanguage(nextLanguage);
        log.info(`切换语言：${language} → ${nextLanguage}`);

        if (props.onLanguageChange) {
            props.onLanguageChange(nextLanguage);
        }

        // 保存用户选择的语言，写入失败时保留当前界面语言并记录错误。
        try {
            await Config.writeValue(
                "i18n",
                "language",
                nextLanguage,
            );
            log.info(`语言配置保存成功：${nextLanguage}`);
        } catch (error) {
            log.error(
                "保存语言配置失败",
                error,
            );
        }
    }

    // 优先返回当前语言文本，缺失时依次回退到英文和翻译键本身。
    function translate(key: string): string {
        const currentTable = translationTables[language];

        if (Object.prototype.hasOwnProperty.call(currentTable, key)) {
            return currentTable[key];
        }

        const englishTable = translationTables["en-US"];

        if (Object.prototype.hasOwnProperty.call(englishTable, key)) {
            const missingKey = `${language}/${key}`;
            if (!reportedFallbacks.has(missingKey)) {
                reportedFallbacks.add(missingKey);
                log.warn(`翻译缺失，使用英文：${missingKey}`);
            }
            return englishTable[key];
        }

        return key;
    }

    const controls: I18nContextValue = {
        language: language,
        setLanguage: updateLanguage,
        translate: translate,
    };

    return (
        <I18nContext.Provider value={controls}>
            {props.children}
        </I18nContext.Provider>
    );
}

// 让界面读取当前语言、切换语言，或按全局键取得显示文本。
export function useI18n(): I18nContextValue {
    const context = useContext(I18nContext);

    if (!context) {
        const message = "useI18n 必须在 I18nProvider 内使用";
        log.error(message);
        throw new Error(message);
    }

    return context;
}
