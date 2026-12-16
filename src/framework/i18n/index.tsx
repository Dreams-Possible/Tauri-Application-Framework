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

// 界面当前支持切换的语言。
export type Language = "zh-CN" | "en-US";

// 启动时恢复用户选择的语言，配置不可用时仍可用默认语言进入工作区。
export async function initializeLanguage(): Promise<Language> {
    try {
        await Config.initialize("i18n", defaultConfig);
        const language = await Config.readValue("i18n", "language");

        if (isLanguage(language)) {
            Log.info(`语言初始化完成：${language}`);
            return language;
        }

        throw new Error(`不支持的语言配置：${String(language)}`);
    } catch (error) {
        Log.error(`恢复语言配置失败：${String(error)}`);
        return "zh-CN";
    }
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
                throw new Error(`翻译键重复：${language}/${key}`);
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
}

// 维护当前界面语言，在语言变化时同步页面标记并保存用户选择。
export function I18nProvider(props: I18nProviderProps) {
    const [language, setLanguage] = useState<Language>(props.initialLanguage);

    useEffect(() => {
        document.documentElement.lang = language;
    }, [language]);

    // 切换界面语言并通知上层，再保存用户选择。
    async function updateLanguage(nextLanguage: Language): Promise<void> {
        setLanguage(nextLanguage);

        if (props.onLanguageChange) {
            props.onLanguageChange(nextLanguage);
        }

        // 保存用户选择的语言，写入失败时保留当前界面语言并记录错误。
        try {
            await Config.writeValue("i18n", "language", nextLanguage);
        } catch (error) {
            Log.error(`保存语言配置失败：${String(error)}`);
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
        throw new Error("useI18n 必须在 I18nProvider 内使用");
    }

    return context;
}
