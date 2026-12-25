// 活动栏用顶部按钮切换侧边栏，底部按钮只控制各自的快捷菜单。
import {
    type ReactNode,
    useState,
} from "react";

import { Log } from "../base/log";
import { useI18n } from "../framework/i18n";

import {
    Activity,
    type ActivityRegistration,
    type ActivityState,
    type BottomActivityMenuItem,
    type BottomActivityRegistration,
    getActivities,
    getBottomMenus,
} from "./activity";
import "./activityBar.css";
import "./menuItems.css";

const log = Log.forModule("activityBar");

// 顶部选中状态来自工作区的活动快照，底部菜单仅在本组件内展开和收起。
export function ActivityBar(state: ActivityState) {
    const { translate } = useI18n();
    const [
        openMenu,
        setOpenMenu,
    ] = useState<BottomActivityRegistration | null>(null);

    // 收起底部菜单，保留当前侧边栏状态。
    function closeMenu(): void {
        setOpenMenu(null);
    }

    // 侧边栏展开时高亮对应的活动入口。
    function renderActivity(registration: ActivityRegistration) {
        const isActive = state.sidebarVisible && registration.id === state.activeId;

        // 再次点击当前入口收起侧边栏，点击其他入口直接切换面板。
        function handleActivityClick(): void {
            closeMenu();
            if (isActive) {
                Activity.close();
                return;
            }
            Activity.open(registration.id);
        }

        return (
            <button
                key={registration.id}
                type="button"
                className="workspace-activity"
                data-active={isActive}
                aria-label={translate(registration.id)}
                aria-pressed={isActive}
                aria-expanded={isActive}
                title={translate(registration.id)}
                onClick={handleActivityClick}
            >
                {registration.icon}
            </button>
        );
    }

    // 底部按钮以菜单是否展开来显示选中状态。
    function renderMenuButton(registration: BottomActivityRegistration) {
        const isOpen = openMenu === registration;

        // 点击当前底部入口切换菜单开关，点击其他入口则替换菜单内容。
        function handleMenuButtonClick(): void {
            if (isOpen) {
                closeMenu();
                return;
            }

            setOpenMenu(registration);
        }

        return (
            <button
                key={registration.id}
                type="button"
                className="workspace-activity"
                data-active={isOpen}
                aria-label={translate(registration.id)}
                aria-haspopup="menu"
                aria-expanded={isOpen}
                title={translate(registration.id)}
                onClick={handleMenuButtonClick}
            >
                {registration.icon}
            </button>
        );
    }

    // 当前底部入口打开时显示其选项，点击空白区域或选项后关闭菜单。
    function renderMenu(): ReactNode {
        if (!openMenu) {
            return null;
        }

        // 底部菜单只转发点击，具体操作由注册该项的应用决定。
        function renderMenuItem(item: BottomActivityMenuItem): ReactNode {
            // 执行命令前收起底部菜单，避免遮挡应用随后打开的界面。
            async function handleMenuItemClick(): Promise<void> {
                closeMenu();
                log.info(`触发底部菜单命令：${item.id}`);
                try {
                    await item.onClick();
                } catch (error) {
                    log.error(
                        `执行底部菜单命令失败：${item.id}`,
                        error,
                    );
                    throw error;
                }
            }

            return (
                <button
                    key={item.id}
                    type="button"
                    className="workspace-menu-item"
                    role="menuitem"
                    onClick={handleMenuItemClick}
                >
                    {translate(item.id)}
                </button>
            );
        }

        return (
            <>
                <button
                    type="button"
                    className="workspace-bottom-activity-menu-backdrop"
                    aria-label={translate("workspace.closeBottomActivityMenu")}
                    tabIndex={-1}
                    onClick={closeMenu}
                />
                <div
                    className="workspace-menu workspace-bottom-activity-menu"
                    role="menu"
                    aria-label={translate(openMenu.id)}
                >
                    {openMenu.items.map(renderMenuItem)}
                </div>
            </>
        );
    }

    return (
        <>
            <nav
                className="workspace-activity-bar"
                aria-label={translate("workspace.activityBar")}
            >
                <div className="workspace-top-activity-list">
                    {getActivities().map(renderActivity)}
                </div>
                <div className="workspace-bottom-activity-list">
                    {getBottomMenus().map(renderMenuButton)}
                </div>
            </nav>
            {renderMenu()}
        </>
    );
}
