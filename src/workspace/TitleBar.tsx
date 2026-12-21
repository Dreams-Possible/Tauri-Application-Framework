// 标题栏承载应用图标、菜单、窗口拖动区域和窗口控制按钮。
import { useState } from "react";
import type {
    FocusEvent,
    KeyboardEvent,
    ReactNode,
} from "react";
import {
    Minus,
    Square,
    X,
} from "lucide-react";

import { Log } from "../base/log";
import { Dialog } from "../framework/dialog";
import { useI18n } from "../framework/i18n";

import type { Translate } from "./messages";
import {
    closeWindow,
    minimizeWindow,
    toggleMaximizeWindow,
} from "./windowActions";

const log = Log.forModule("titleBar");

// 菜单项按注册顺序显示，点击后执行对应操作。
interface MenuItem {
    content: string;
    // 辅助文字仅用于展示，可以是快捷键或其他翻译键。
    auxiliaryText?: string;
    // 点击时传入当前语言的翻译函数，业务回调须根据最新状态判断能否执行。
    onClick: (translate: Translate) => void | Promise<void>;
}

// 标题和选项内容使用翻译键，未注册翻译时显示原文。
export interface MenuRegistration {
    title: string;
    items: MenuItem[];
}

// 图标内容可以为空，是否已注册由外层对象表示。
let appIcon: { node: ReactNode } | undefined;
const menus: MenuRegistration[] = [];

// 应用启动时只能指定一次图标，避免不同模块互相覆盖。
export function registerAppIcon(icon: ReactNode): void {
    if (appIcon) {
        const message = "应用图标已注册";
        log.error(message);
        throw new Error(message);
    }
    appIcon = { node: icon };
    log.info("已注册应用图标");
}

// 应用菜单按注册顺序追加，同一标题只能注册一次。
export function registerMenu(menu: MenuRegistration): void {
    for (const existing of menus) {
        if (existing.title === menu.title) {
            const message = `菜单标题重复：${menu.title}`;
            log.error(message);
            throw new Error(message);
        }
    }
    menus.push(menu);
    log.info(`注册菜单：${menu.title}，共 ${menu.items.length} 项`);
}

// 按注册顺序渲染菜单，负责展开、收起和执行选中的命令。
function MenuBar() {
    const { translate } = useI18n();
    const [
        activeMenu,
        setActiveMenu,
    ] = useState<string | null>(null);

    // 焦点离开整个菜单栏时收起选项，允许在标题和命令间移动焦点。
    function handleBlur(event: FocusEvent<HTMLElement>) {
        if (!event.currentTarget.contains(event.relatedTarget)) {
            setActiveMenu(null);
        }
    }

    // 取消选择时把焦点交回当前标题。
    function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
        if (event.key === "Escape" && activeMenu !== null) {
            event.currentTarget.querySelector<HTMLButtonElement>('[aria-expanded="true"]')?.focus();
            setActiveMenu(null);
        }
    }

    // 先收起菜单，再执行命令，避免弹出文件对话框后菜单仍停留在屏幕上。
    function renderItem(
        item: MenuItem,
        index: number,
    ) {
        // 各菜单自行处理业务错误，此处只接收未处理的命令异常。
        async function handleClick() {
            setActiveMenu(null);
            // 命令可能弹出确认框或被用户取消，业务结果由实际操作方记录。
            log.info(`触发菜单命令：${item.content}`);
            try {
                await item.onClick(translate);
            } catch (error) {
                const action = translate(item.content);
                const title = translate("workspace.menu.failed").replace(
                    "{action}",
                    // 菜单文字中可能包含替换字符串的特殊字符。
                    function insertAction() {
                        return action;
                    },
                );
                log.error(
                    `执行菜单命令失败：${item.content}`,
                    error,
                );
                try {
                    await Dialog.error(`${title}\n${String(error)}`);
                } catch (dialogError) {
                    log.error(
                        `显示菜单错误提示失败：${item.content}`,
                        dialogError,
                    );
                }
            }
        }

        let auxiliaryText: ReactNode = null;
        if (item.auxiliaryText) {
            auxiliaryText = (
                <span className="workspace-menu-auxiliary">
                    {translate(item.auxiliaryText)}
                </span>
            );
        }

        return (
            <button
                key={index}
                type="button"
                className="workspace-menu-item"
                onClick={handleClick}
            >
                <span>{translate(item.content)}</span>
                {auxiliaryText}
            </button>
        );
    }

    // 标题下方只显示当前展开的命令列表。
    function renderMenu(menu: MenuRegistration) {
        const expanded = activeMenu === menu.title;

        // 再次点击同一标题时收起菜单。
        function handleClick() {
            if (expanded) {
                setActiveMenu(null);
                return;
            }
            setActiveMenu(menu.title);
        }

        // 已打开菜单时，移到相邻标题即可查看其命令。
        function handleMouseEnter() {
            if (activeMenu !== null) {
                setActiveMenu(menu.title);
            }
        }

        let options: ReactNode = null;
        if (expanded) {
            options = (
                <div className="workspace-title-options">
                    {menu.items.map(renderItem)}
                </div>
            );
        }
        return (
            <div
                className="workspace-title-menu"
                key={menu.title}
            >
                <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={handleClick}
                    onMouseEnter={handleMouseEnter}
                >
                    {translate(menu.title)}
                </button>
                {options}
            </div>
        );
    }

    return (
        <nav
            className="workspace-menubar"
            onBlur={handleBlur}
            onKeyDown={handleKeyDown}
        >
            {menus.map(renderMenu)}
        </nav>
    );
}

// 组合应用图标、已注册的菜单和当前窗口的控制按钮。
export function TitleBar() {
    const { translate } = useI18n();

    // 最小化当前窗口。
    function handleMinimize() {
        void minimizeWindow(translate);
    }

    // 在最大化和还原之间切换。
    function handleToggleMaximize() {
        void toggleMaximizeWindow(translate);
    }

    // 请求关闭窗口，退出前的文件处理由工作区负责。
    function handleClose() {
        void closeWindow(translate);
    }

    return (
        <header
            className="workspace-title-bar"
            data-tauri-drag-region={true}
        >
            <div className="workspace-app-icon">
                {appIcon?.node}
            </div>
            <MenuBar />
            <div
                className="workspace-title-drag"
                data-tauri-drag-region={true}
            />
            <div className="workspace-window-controls">
                <button
                    type="button"
                    className="workspace-window-control"
                    aria-label={translate("workspace.minimize")}
                    title={translate("workspace.minimize")}
                    onClick={handleMinimize}
                >
                    <Minus
                        size={16}
                        strokeWidth={1}
                        aria-hidden={true}
                    />
                </button>
                <button
                    type="button"
                    className="workspace-window-control"
                    aria-label={translate("workspace.maximize")}
                    title={translate("workspace.maximize")}
                    onClick={handleToggleMaximize}
                >
                    <Square
                        size={16}
                        strokeWidth={1}
                        aria-hidden={true}
                    />
                </button>
                <button
                    type="button"
                    className="workspace-window-control workspace-window-close"
                    aria-label={translate("workspace.closeWindow")}
                    title={translate("workspace.closeWindow")}
                    onClick={handleClose}
                >
                    <X
                        size={16}
                        strokeWidth={1}
                        aria-hidden={true}
                    />
                </button>
            </div>
        </header>
    );
}
