// 在工作区最上层显示右键菜单，避免编辑器分栏和滚动区域裁剪菜单。
import {
    type FocusEvent,
    type KeyboardEvent,
    useLayoutEffect,
    useRef,
} from "react";

import { useI18n } from "../framework/i18n";

import {
    ContextMenu,
    useContextMenu,
} from "./contextMenu";
import { MenuItems } from "./MenuItems";
import "./contextMenu.css";

// 右侧或下方放不下时，沿对应方向翻到指针另一侧。
function menuOffset(
    point: number,
    size: number,
    limit: number,
): number {
    if (point + size > limit) {
        return Math.max(
            0,
            point - size,
        );
    }
    return point;
}

// 仅在菜单打开期间定位和监听外部操作。
export function ContextMenuView() {
    const { translate } = useI18n();
    const menu = useContextMenu();
    const menuRef = useRef<HTMLDivElement>(null);

    // 显示前按实际菜单尺寸定位，长命令和辅助文字也计入宽度。
    useLayoutEffect(function showMenu() {
        const element = menuRef.current;
        if (!menu || !element) {
            return;
        }
        const bounds = element.getBoundingClientRect();
        const left = menuOffset(
            menu.clientX,
            bounds.width,
            window.innerWidth,
        );
        const top = menuOffset(
            menu.clientY,
            bounds.height,
            window.innerHeight,
        );
        element.style.left = `${left}px`;
        element.style.top = `${top}px`;
        element.querySelector("button")?.focus({ preventScroll: true });

        // 不用遮罩拦截点击，让其他区域仍能响应本次操作或打开自己的菜单。
        const handleOutsidePress = (event: PointerEvent) => {
            if (event.target instanceof Node && !element.contains(event.target)) {
                ContextMenu.close();
            }
        };

        window.addEventListener(
            "pointerdown",
            handleOutsidePress,
            true,
        );
        window.addEventListener(
            "blur",
            ContextMenu.close,
        );
        window.addEventListener(
            "resize",
            ContextMenu.close,
        );

        // 收起或替换菜单时解除本次监听。
        return function stopListening() {
            window.removeEventListener(
                "pointerdown",
                handleOutsidePress,
                true,
            );
            window.removeEventListener(
                "blur",
                ContextMenu.close,
            );
            window.removeEventListener(
                "resize",
                ContextMenu.close,
            );
        };
    }, [menu]);

    if (!menu) {
        return null;
    }

    // 键盘焦点离开菜单时收起，在选项之间移动时保持展开。
    function handleBlur(event: FocusEvent<HTMLDivElement>) {
        if (!event.currentTarget.contains(event.relatedTarget)) {
            ContextMenu.close();
        }
    }

    // Escape 取消，上下键循环选择，回车和空格沿用按钮的原生操作。
    function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
        if (event.key === "Escape") {
            event.preventDefault();
            ContextMenu.close();
            return;
        }
        if (!(event.target instanceof HTMLButtonElement)) {
            return;
        }
        if (event.key !== "ArrowDown" && event.key !== "ArrowUp") {
            return;
        }
        event.preventDefault();
        const buttons = Array.from(event.currentTarget.querySelectorAll("button"));
        const index = buttons.indexOf(event.target);
        let next = index + 1;
        if (event.key === "ArrowUp") {
            next = index - 1;
        }
        buttons[(next + buttons.length) % buttons.length].focus();
    }

    return (
        <div
            ref={menuRef}
            className="workspace-menu workspace-context-menu"
            role="menu"
            aria-label={translate("workspace.contextMenu")}
            onBlur={handleBlur}
            onKeyDown={handleKeyDown}
        >
            <MenuItems
                items={menu.items}
                onClose={ContextMenu.close}
            />
        </div>
    );
}
