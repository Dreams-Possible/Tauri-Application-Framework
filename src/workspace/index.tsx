// 集中注册工作区条目，并提供活动栏、侧边面板、编辑器和状态栏的统一布局。
import {
    createContext,
    useContext,
    useEffect,
    useRef,
    useState,
} from "react";
import type { ReactNode } from "react";
import { Allotment } from "allotment";
import { X } from "lucide-react";
import "allotment/dist/style.css";

import { Log } from "../base/log";
import { useI18n } from "../framework/i18n";
import { useShortcut } from "../framework/shortcut";

import {
    closeFile,
    createFile,
    openFile,
    saveFile,
    saveFileAs,
} from "./fileActions";
import { FileStatus } from "./FileStatus";
import "./messages";
import type { Translate } from "./messages";
import {
    registerMenu,
    TitleBar,
} from "./TitleBar";
import { useWindowCloseGuard } from "./windowActions";
import "./workspace.css";

const log = Log.forModule("workspace");

export { SpaceFile } from "./spaceFile";
export type { FileFormat } from "./spaceFile";
export { registerAppIcon } from "./TitleBar";
export { registerMenu };
export type { MenuRegistration } from "./TitleBar";

// 一个活动栏入口及点击后在侧边区域显示的内容。
export interface TopActivityRegistration {
    id: string;
    icon: ReactNode;
    sidebar: ReactNode;
}

// 一个可以通过工作区 API 打开的业务编辑器。
export interface EditorRegistration {
    id: string;
    view: ReactNode;
}

// 菜单选项回调可以使用工作区提供的操作，但不依赖 React 组件上下文。
export interface BottomActivityMenuControls {
    openFrontWindow: (id: string) => void;
}

// 一个菜单选项使用 id 查询显示文本，点击后执行程序自己的操作。
export interface BottomActivityMenuItem {
    id: string;
    onClick: (controls: BottomActivityMenuControls) => void;
}

// 一个底部活动入口只负责打开菜单，不参与顶部入口与侧边栏的联动。
export interface BottomActivityRegistration {
    id: string;
    icon: ReactNode;
    items: BottomActivityMenuItem[];
}

// 一个状态条目由程序提供显示内容，并可选择提供点击后的业务操作。
export interface StatusRegistration {
    id: string;
    view: ReactNode;
    onClick?: () => void;
}

// 工作区用 id 翻译窗口标题，程序只提供窗口正文。
export interface FrontWindowRegistration {
    id: string;
    view: ReactNode;
}

// 已注册视图可以开关编辑器、打开前置窗口。
interface WorkspaceContextValue {
    openEditor: (id: string) => void;
    closeEditor: (id: string) => void;
    openFrontWindow: (id: string) => void;
}

// 侧边栏最小宽度来自 VS Code sidebar/sidebarPart.ts 中的 minimumWidth。
const minimumSidebarWidth = 170;

// 编辑器最小宽度来自 VS Code editor/editor.ts 中的 DEFAULT_EDITOR_MIN_DIMENSIONS.width。
const minimumEditorWidth = 220;

// 按注册顺序保存活动入口，启动后不提供动态增删。
const topActivityRegistrations: TopActivityRegistration[] = [];

// 按注册顺序保存底部活动入口，启动后不提供动态增删。
const bottomActivityRegistrations: BottomActivityRegistration[] = [];

// 按注册顺序保存可供打开的编辑器，启动后不提供动态增删。
const editorRegistrations: EditorRegistration[] = [];

// 按注册顺序保存状态文本，启动后不提供动态增删。
const statusRegistrations: StatusRegistration[] = [];

// 按 id 保存前置窗口内容，注册本身不会改变窗口的关闭状态。
const frontWindowRegistrations: FrontWindowRegistration[] = [];

// 让已注册的编辑器视图操作包含自己的工作区。
const WorkspaceContext = createContext<WorkspaceContextValue | undefined>(undefined);

// 菜单右侧提示与键盘绑定共用同一份定义。
const fileShortcuts = {
    create: "Ctrl+N",
    open: "Ctrl+O",
    save: "Ctrl+S",
    saveAs: "Ctrl+Shift+S",
};

// 从菜单关闭文件时无需继续退出窗口。
async function handleCloseFile(translate: Translate) {
    await closeFile(translate);
}

// 工作区先注册文件菜单，随后由各应用通过同一入口追加菜单。
registerMenu({
    title: "workspace.file",
    items: [
        {
            content: "workspace.file.create",
            auxiliaryText: fileShortcuts.create,
            onClick: createFile,
        },
        {
            content: "workspace.file.open",
            auxiliaryText: fileShortcuts.open,
            onClick: openFile,
        },
        {
            content: "workspace.file.save",
            auxiliaryText: fileShortcuts.save,
            onClick: saveFile,
        },
        {
            content: "workspace.file.saveAs",
            auxiliaryText: fileShortcuts.saveAs,
            onClick: saveFileAs,
        },
        {
            content: "workspace.file.close",
            onClick: handleCloseFile,
        },
    ],
});

// 默认文件状态排在应用注册的业务状态之前。
registerStatus({
    id: "workspace.file",
    view: <FileStatus />,
});

// 工作区注册和调用约定被破坏时，记录原因并保留原有的异常传播。
function failWorkspaceOperation(message: string): never {
    log.error(message);
    throw new Error(message);
}

// 同类条目只能注册一次，成功写入后记录所属区域和标识。
function registerEntry<T extends { id: string }>(
    area: string,
    registrations: T[],
    entry: T,
): void {
    for (const registration of registrations) {
        if (registration.id === entry.id) {
            failWorkspaceOperation(`工作区条目 ID 重复：${entry.id}`);
        }
    }
    registrations.push(entry);
    log.info(`注册${area}：${entry.id}`);
}

// 注册一个活动入口，点击后在侧边区域显示调用方提供的面板。
export function registerTopActivity(registration: TopActivityRegistration): void {
    registerEntry(
        "顶部活动入口",
        topActivityRegistrations,
        registration,
    );
}

// 注册一个底部活动入口及其选项，点击入口时由工作区统一显示菜单。
export function registerBottomActivity(registration: BottomActivityRegistration): void {
    registerEntry(
        "底部活动入口",
        bottomActivityRegistrations,
        registration,
    );
}

// 注册一个编辑器定义，之后可由其 id 在工作区中打开。
export function registerEditor(registration: EditorRegistration): void {
    registerEntry(
        "编辑器",
        editorRegistrations,
        registration,
    );
}

// 注册一个状态条目，工作区提供统一外壳，程序提供显示内容和可选操作。
export function registerStatus(registration: StatusRegistration): void {
    registerEntry(
        "状态栏条目",
        statusRegistrations,
        registration,
    );
}

// 注册一个前置窗口的内容，之后只能通过其 id 主动唤起。
export function registerFrontWindow(registration: FrontWindowRegistration): void {
    registerEntry(
        "前置窗口",
        frontWindowRegistrations,
        registration,
    );
}

// 组合已注册的工作区条目，并维护活动入口和编辑器标签的当前状态。
export function Workspace() {
    const { translate } = useI18n();
    useWindowCloseGuard();
    const initialized = useRef(false);

    // 只在首次完成挂载后记录初始化，避免开发模式重复执行副作用时重复报告。
    useEffect(function logWorkspaceReady() {
        if (!initialized.current) {
            initialized.current = true;
            log.info("工作区初始化完成");
        }
    }, []);

    // 新建快捷键与文件菜单共用未保存修改的处理流程。
    function handleCreateShortcut() {
        void createFile(translate);
    }

    // 打开快捷键直接触发工作区的文件选择。
    function handleOpenShortcut() {
        void openFile(translate);
    }

    // 保存快捷键与文件菜单共用保存入口。
    function handleSaveShortcut() {
        void saveFile(translate);
    }

    // 另存为快捷键始终请求选择保存位置。
    function handleSaveAsShortcut() {
        void saveFileAs(translate);
    }

    useShortcut(
        fileShortcuts.create,
        handleCreateShortcut,
    );
    useShortcut(
        fileShortcuts.open,
        handleOpenShortcut,
    );
    useShortcut(
        fileShortcuts.save,
        handleSaveShortcut,
    );
    useShortcut(
        fileShortcuts.saveAs,
        handleSaveAsShortcut,
    );

    // 参考 VS Code layout.ts，首次布局取窗口宽度的四分之一，上限为 300px。
    const [preferredSidebarWidth] = useState(() => {
        return Math.min(300, window.innerWidth / 4);
    });
    const [activeTopActivityId, setActiveTopActivityId] = useState<string | undefined>(
        topActivityRegistrations[0]?.id,
    );
    const [sidebarVisible, setSidebarVisible] = useState(topActivityRegistrations.length > 0);
    const [openBottomActivityMenuId, setOpenBottomActivityMenuId] = useState<string | null>(null);

    // 关闭底部活动菜单，不影响顶部入口和侧边栏的当前状态。
    function closeBottomActivityMenu(): void {
        setOpenBottomActivityMenuId(null);
    }

    // 拖动分隔条收起或展开侧边栏时，同步活动按钮和面板接缝。
    function handlePaneVisibility(index: number, visible: boolean): void {
        if (index === 0) {
            setSidebarVisible(visible);
        }
    }
    const [openEditorIds, setOpenEditorIds] = useState<string[]>([]);
    const [activeEditorId, setActiveEditorId] = useState<string | undefined>(undefined);
    const [frontWindowId, setFrontWindowId] = useState<string | null>(null);

    // 将已注册但尚未打开的编辑器加入标签区，并把焦点切换到该编辑器。
    function openEditor(id: string): void {
        const exists = editorRegistrations.some((registration) => {
            return registration.id === id;
        });

        if (!exists) {
            failWorkspaceOperation(`未注册的工作区编辑器：${id}`);
        }

        if (!openEditorIds.includes(id)) {
            setOpenEditorIds([
                ...openEditorIds,
                id,
            ]);
            log.info(`打开编辑器：${id}`);
        } else if (id !== activeEditorId) {
            log.info(`切换到已打开的编辑器：${id}`);
        }
        setActiveEditorId(id);
    }

    // 移除指定编辑器标签；关闭当前标签时切换到相邻的已打开标签。
    function closeEditor(id: string): void {
        const closingIndex = openEditorIds.indexOf(id);

        if (closingIndex < 0) {
            log.warn(`忽略关闭请求，编辑器未打开：${id}`);
            return;
        }

        const remainingIds = openEditorIds.filter((editorId) => {
            return editorId !== id;
        });
        setOpenEditorIds(remainingIds);

        if (activeEditorId === id) {
            const nextActiveId = remainingIds[closingIndex] ?? remainingIds[closingIndex - 1];
            setActiveEditorId(nextActiveId);
        }
        log.info(`关闭编辑器：${id}`);
    }

    // 让唯一的前置窗口显示指定注册项，已有内容时直接替换。
    function openFrontWindow(id: string): void {
        const exists = frontWindowRegistrations.some((registration) => {
            return registration.id === id;
        });

        if (!exists) {
            failWorkspaceOperation(`未注册的前置窗口：${id}`);
        }

        setFrontWindowId(id);
        if (frontWindowId === null) {
            log.info(`打开前置窗口：${id}`);
        } else if (frontWindowId !== id) {
            log.info(`将前置窗口从 ${frontWindowId} 切换到 ${id}`);
        }
    }

    // 清空当前前置窗口 id，使浮层及其内容一起卸载。
    function closeFrontWindow(): void {
        if (frontWindowId !== null) {
            log.info(`关闭前置窗口：${frontWindowId}`);
        }
        setFrontWindowId(null);
    }

    const activeTopActivity = topActivityRegistrations.find((registration) => {
        return registration.id === activeTopActivityId;
    });
    const openBottomActivityMenu = bottomActivityRegistrations.find((registration) => {
        return registration.id === openBottomActivityMenuId;
    });
    const activeEditor = editorRegistrations.find((registration) => {
        return registration.id === activeEditorId;
    });
    const activeFrontWindow = frontWindowRegistrations.find((registration) => {
        return registration.id === frontWindowId;
    });
    const controls: WorkspaceContextValue = {
        openEditor: openEditor,
        closeEditor: closeEditor,
        openFrontWindow: openFrontWindow,
    };

    // 当前底部入口打开时显示其选项，点击空白区域或选项后关闭菜单。
    function renderBottomActivityMenu(): ReactNode {
        if (!openBottomActivityMenu) {
            return null;
        }

        const menuControls: BottomActivityMenuControls = {
            openFrontWindow: openFrontWindow,
        };

        // 将单个注册选项转换为统一按钮，并把工作区操作交给程序回调。
        function renderMenuItem(item: BottomActivityMenuItem): ReactNode {
            // 菜单完成当前操作后即关闭，前置窗口等后续界面由程序自行打开。
            async function handleMenuItemClick(): Promise<void> {
                closeBottomActivityMenu();
                log.info(`触发底部菜单命令：${item.id}`);
                try {
                    await item.onClick(menuControls);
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
                    onClick={closeBottomActivityMenu}
                />
                <div
                    className="workspace-bottom-activity-menu"
                    role="menu"
                    aria-label={translate(openBottomActivityMenu.id)}
                >
                    {openBottomActivityMenu.items.map(renderMenuItem)}
                </div>
            </>
        );
    }

    // 仅在存在当前 id 时挂载对应内容，否则保持前置窗口完全关闭。
    function renderFrontWindow(): ReactNode {
        if (!activeFrontWindow) {
            return null;
        }

        return (
            <div className="workspace-front-window-backdrop">
                <section
                    className="workspace-front-window"
                    role="dialog"
                    aria-modal={true}
                    aria-labelledby="workspace-front-window-title"
                >
                    <header className="workspace-front-window-header">
                        <strong id="workspace-front-window-title">
                            {translate(activeFrontWindow.id)}
                        </strong>
                        <button
                            type="button"
                            aria-label={translate("workspace.closeWindow")}
                            title={translate("workspace.closeWindow")}
                            onClick={closeFrontWindow}
                        >
                            <X size={16} aria-hidden={true} />
                        </button>
                    </header>
                    <div className="workspace-front-window-content">
                        {activeFrontWindow.view}
                    </div>
                </section>
            </div>
        );
    }

    return (
        <WorkspaceContext.Provider value={controls}>
            <div className="workspace" data-sidebar-visible={sidebarVisible}>
                <TitleBar />
                <nav
                    className="workspace-activity-bar"
                    aria-label={translate("workspace.activityBar")}
                >
                    <div className="workspace-top-activity-list">
                        {topActivityRegistrations.map((registration) => {
                            const isActive = sidebarVisible && registration.id === activeTopActivityId;

                            // 再次点击当前入口收起侧边栏，点击其他入口直接切换面板。
                            function selectTopActivity(): void {
                                closeBottomActivityMenu();
                                setActiveTopActivityId(registration.id);
                                setSidebarVisible(!isActive);
                                if (isActive) {
                                    log.info(`收起侧边栏：${registration.id}`);
                                } else {
                                    log.info(`显示侧边栏：${registration.id}`);
                                }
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
                                    onClick={selectTopActivity}
                                >
                                    {registration.icon}
                                </button>
                            );
                        })}
                    </div>
                    <div className="workspace-bottom-activity-list">
                        {bottomActivityRegistrations.map((registration) => {
                            const isOpen = registration.id === openBottomActivityMenuId;

                            // 点击当前底部入口切换菜单开关，点击其他入口则替换菜单内容。
                            function toggleBottomActivityMenu(): void {
                                if (isOpen) {
                                    closeBottomActivityMenu();
                                    return;
                                }

                                setOpenBottomActivityMenuId(registration.id);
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
                                    onClick={toggleBottomActivityMenu}
                                >
                                    {registration.icon}
                                </button>
                            );
                        })}
                    </div>
                </nav>
                {renderBottomActivityMenu()}

                <Allotment
                    className="workspace-split"
                    separator={false}
                    onVisibleChange={handlePaneVisibility}
                >
                    <Allotment.Pane
                        visible={sidebarVisible}
                        snap={true}
                        preferredSize={preferredSidebarWidth}
                        minSize={minimumSidebarWidth}
                    >
                        <aside className="workspace-sidebar">
                            {activeTopActivity?.sidebar}
                        </aside>
                    </Allotment.Pane>
                    <Allotment.Pane minSize={minimumEditorWidth}>
                        <main className="workspace-editor-area">
                            <div className="workspace-editor-tabs">
                                {openEditorIds.map((id) => {
                                    const isActive = id === activeEditorId;

                                    // 标签主体用于切换当前显示的编辑器。
                                    function selectEditor(): void {
                                        openEditor(id);
                                    }

                                    // 标签末尾按钮只关闭当前这一项编辑器。
                                    function closeCurrentEditor(): void {
                                        closeEditor(id);
                                    }

                                    return (
                                        <div
                                            key={id}
                                            className="workspace-editor-tab"
                                            data-active={isActive}
                                        >
                                            <button
                                                type="button"
                                                className="workspace-editor-select"
                                                aria-pressed={isActive}
                                                onClick={selectEditor}
                                            >
                                                {translate(id)}
                                            </button>
                                            <button
                                                type="button"
                                                className="workspace-editor-close"
                                                aria-label={translate("workspace.closeEditor")}
                                                title={translate("workspace.closeEditor")}
                                                onClick={closeCurrentEditor}
                                            >
                                                ×
                                            </button>
                                        </div>
                                    );
                                })}
                            </div>
                            <section className="workspace-editor-view">
                                {activeEditor?.view}
                            </section>
                        </main>
                    </Allotment.Pane>
                </Allotment>

                <footer className="workspace-status-bar">
                    {statusRegistrations.map((registration) => {
                        // 没有点击操作时保持普通文本外观，避免产生可点击的错觉。
                        if (!registration.onClick) {
                            return (
                                <span
                                    key={registration.id}
                                    className="workspace-status-item"
                                >
                                    {registration.view}
                                </span>
                            );
                        }

                        const onClick = registration.onClick;

                        // 记录状态栏操作的来源，便于将回调异常定位到注册项。
                        async function handleStatusClick() {
                            log.info(`触发状态栏操作：${registration.id}`);
                            try {
                                await onClick();
                            } catch (error) {
                                log.error(
                                    `状态栏操作失败：${registration.id}`,
                                    error,
                                );
                                throw error;
                            }
                        }

                        return (
                            <button
                                key={registration.id}
                                type="button"
                                className="workspace-status-item"
                                onClick={handleStatusClick}
                            >
                                {registration.view}
                            </button>
                        );
                    })}
                </footer>
                {renderFrontWindow()}
            </div>
        </WorkspaceContext.Provider>
    );
}

// 让已注册的编辑器视图打开或关闭工作区中的编辑器。
export function useWorkspace(): WorkspaceContextValue {
    const context = useContext(WorkspaceContext);

    if (!context) {
        failWorkspaceOperation("useWorkspace 必须在 Workspace 内使用");
    }

    return context;
}
