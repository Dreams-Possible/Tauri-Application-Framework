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
import { useI18n } from "../framework/i18n";
import { Work } from "../framework/work";
import { appWindow } from "../platform";

// 菜单项按注册顺序显示，点击后执行对应操作。
interface MenuItem {
    content: string;
    onClick: () => void | Promise<void>;
}

// 标题和选项内容使用翻译键，未注册翻译时显示原文。
export interface MenuRegistration {
    title: string;
    items: MenuItem[];
}

let appIcon: ReactNode = null;
const menus: MenuRegistration[] = [];

// 启动时多次指定图标，以最后一次注册的内容为准。
export function registerAppIcon(icon: ReactNode): void {
    appIcon = icon;
}

// 同一标题只能注册一次，避免两个菜单入口使用相同的标识。
export function registerMenu(menu: MenuRegistration): void {
    for (const existing of menus) {
        if (existing.title === menu.title) {
            throw new Error(`菜单标题重复：${menu.title}`);
        }
    }
    menus.push(menu);
}

// 文件菜单固定排在首位，直接操作当前工作区文件。
registerMenu({
    title: "workspace.file",
    items: [
        {
            content: "workspace.file.open",
            onClick: Work.open,
        },
        {
            content: "workspace.file.save",
            onClick: Work.save,
        },
        {
            content: "workspace.file.close",
            onClick: Work.close,
        },
    ],
});

// 同时只展开一个菜单，展开后可移动鼠标切换标题。
function MenuBar() {
    const { translate } = useI18n();
    const [
        active,
        setActive,
    ] = useState<MenuRegistration | null>(null);

    // 焦点离开整个菜单栏时收起选项，允许在标题和命令间移动焦点。
    function handleBlur(event: FocusEvent<HTMLElement>) {
        if (!event.currentTarget.contains(event.relatedTarget)) {
            setActive(null);
        }
    }

    // 取消选择时把焦点交回当前标题。
    function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
        if (event.key === "Escape" && active) {
            event.currentTarget.querySelector<HTMLButtonElement>('[aria-expanded="true"]')?.focus();
            setActive(null);
        }
    }

    // 先收起菜单，再执行命令，避免弹出文件对话框后菜单仍停留在屏幕上。
    function renderItem(
        item: MenuItem,
        index: number,
    ) {
        // 操作失败时保留错误记录，并让用户看到失败原因。
        async function handleClick() {
            setActive(null);
            try {
                await item.onClick();
            } catch (error) {
                Log.error(String(error));
                window.alert(String(error));
            }
        }

        return (
            <button
                key={index}
                type="button"
                className="workspace-menu-item"
                onClick={handleClick}
            >
                {translate(item.content)}
            </button>
        );
    }

    // 标题下方只显示当前展开的命令列表。
    function renderMenu(menu: MenuRegistration) {
        const expanded = active === menu;

        // 再次点击同一标题时收起菜单。
        function handleClick() {
            if (expanded) {
                setActive(null);
                return;
            }
            setActive(menu);
        }

        // 已打开菜单时，移到相邻标题即可查看其命令。
        function handleMouseEnter() {
            if (active) {
                setActive(menu);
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

// 最小化失败时记录平台错误，同时保留当前界面。
function handleMinimizeError(error: unknown): void {
    Log.error(`最小化窗口失败：${String(error)}`);
}

// 最大化或还原失败时记录平台错误，同时保留当前界面。
function handleMaximizeError(error: unknown): void {
    Log.error(`最大化或还原窗口失败：${String(error)}`);
}

// 关闭窗口失败时记录平台错误，避免用户操作没有反馈。
function handleCloseError(error: unknown): void {
    Log.error(`关闭窗口失败：${String(error)}`);
}

// 显示自绘标题栏，并通过平台层操作当前桌面窗口。
export function TitleBar() {
    const { translate } = useI18n();

    // 将当前桌面窗口最小化。
    function minimizeWindow(): void {
        appWindow.minimize().catch(handleMinimizeError);
    }

    // 在窗口最大化和还原状态之间切换。
    function toggleMaximizeWindow(): void {
        appWindow.toggleMaximize().catch(handleMaximizeError);
    }

    // 请求关闭当前桌面窗口。
    function closeWindow(): void {
        appWindow.close().catch(handleCloseError);
    }

    return (
        <header
            className="workspace-title-bar"
            data-tauri-drag-region={true}
        >
            <div className="workspace-app-icon">
                {appIcon}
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
                    onClick={minimizeWindow}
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
                    onClick={toggleMaximizeWindow}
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
                    onClick={closeWindow}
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
