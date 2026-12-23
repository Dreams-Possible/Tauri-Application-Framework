// 标题栏和右键菜单共用命令显示、翻译、执行和错误提示。
import type { ReactNode } from "react";

import { Log } from "../base/log";
import { Dialog } from "../framework/dialog";
import { useI18n } from "../framework/i18n";

import type { Translate } from "./messages";
import "./menuItems.css";

const log = Log.forModule("menu");

// 菜单项按注册顺序显示，点击后执行对应操作。
export interface MenuItem {
    content: string;
    // 辅助文字仅用于展示，可以是快捷键或其他翻译键。
    auxiliaryText?: string;
    // 点击时传入当前语言的翻译函数，业务回调须根据最新状态判断能否执行。
    onClick: (translate: Translate) => void | Promise<void>;
}

// 容器负责显示位置和关闭方式，命令只需通知容器收起菜单。
interface MenuItemsProps {
    items: readonly MenuItem[];
    onClose: () => void;
}

// 按调用方提供的顺序展示命令和可选的辅助文字。
export function MenuItems(props: MenuItemsProps) {
    const { translate } = useI18n();

    // 先收起菜单，再执行命令，避免弹出文件对话框后菜单仍停留在屏幕上。
    function renderItem(
        item: MenuItem,
        index: number,
    ) {
        // 各菜单自行处理业务错误，此处只接收未处理的命令异常。
        async function handleClick() {
            props.onClose();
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
                className="workspace-menu-item workspace-menu-command"
                role="menuitem"
                onClick={handleClick}
            >
                <span>{translate(item.content)}</span>
                {auxiliaryText}
            </button>
        );
    }

    return props.items.map(renderItem);
}
