// 集中注册工作区条目，并提供活动栏、侧边面板、编辑器和状态栏的统一布局。
import {
    createContext,
    useContext,
    useState,
} from "react";
import type { ReactNode } from "react";
import { Allotment } from "allotment";
import { X } from "lucide-react";
import "allotment/dist/style.css";
import {
    registerTranslations,
    useI18n,
} from "../framework/i18n";
import { TitleBar } from "./TitleBar";
import "./workspace.css";

// 一个活动栏入口及点击后在侧边区域显示的内容。
export interface ActivityRegistration {
    id: string;
    icon: ReactNode;
    sidebar: ReactNode;
}

// 一个可以通过工作区 API 打开的业务编辑器。
export interface EditorRegistration {
    id: string;
    view: ReactNode;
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
const activityRegistrations: ActivityRegistration[] = [];

// 按注册顺序保存可供打开的编辑器，启动后不提供动态增删。
const editorRegistrations: EditorRegistration[] = [];

// 按注册顺序保存状态文本，启动后不提供动态增删。
const statusRegistrations: StatusRegistration[] = [];

// 按 id 保存前置窗口内容，注册本身不会改变窗口的关闭状态。
const frontWindowRegistrations: FrontWindowRegistration[] = [];

// 让已注册的编辑器视图操作包含自己的工作区。
const WorkspaceContext = createContext<WorkspaceContextValue | undefined>(undefined);

// 注册工作区自身需要的无障碍名称，业务条目仍统一使用各自的 id 查询文本。
registerTranslations({
    "zh-CN": {
        "workspace.activityBar": "活动栏",
        "workspace.closeEditor": "关闭编辑器",
        "workspace.minimize": "最小化",
        "workspace.maximize": "最大化或还原",
        "workspace.closeWindow": "关闭窗口",
    },
    "en-US": {
        "workspace.activityBar": "Activity bar",
        "workspace.closeEditor": "Close editor",
        "workspace.minimize": "Minimize",
        "workspace.maximize": "Maximize or restore",
        "workspace.closeWindow": "Close window",
    },
});

// 在写入前拒绝同类条目中的重复 id，避免界面入口指向不唯一。
function ensureUniqueId(
    registrations: { id: string }[],
    id: string,
): void {
    for (const registration of registrations) {
        if (registration.id === id) {
            throw new Error(`工作区条目 ID 重复：${id}`);
        }
    }
}

// 注册一个活动入口，点击后在侧边区域显示调用方提供的面板。
export function registerActivity(registration: ActivityRegistration): void {
    ensureUniqueId(activityRegistrations, registration.id);
    activityRegistrations.push(registration);
}

// 注册一个编辑器定义，之后可由其 id 在工作区中打开。
export function registerEditor(registration: EditorRegistration): void {
    ensureUniqueId(editorRegistrations, registration.id);
    editorRegistrations.push(registration);
}

// 注册一个状态条目，工作区提供统一外壳，程序提供显示内容和可选操作。
export function registerStatus(registration: StatusRegistration): void {
    ensureUniqueId(statusRegistrations, registration.id);
    statusRegistrations.push(registration);
}

// 注册一个前置窗口的内容，之后只能通过其 id 主动唤起。
export function registerFrontWindow(registration: FrontWindowRegistration): void {
    ensureUniqueId(frontWindowRegistrations, registration.id);
    frontWindowRegistrations.push(registration);
}

// 组合已注册的工作区条目，并维护活动入口和编辑器标签的当前状态。
export function Workspace() {
    const { translate } = useI18n();
    // 参考 VS Code layout.ts，首次布局取窗口宽度的四分之一，上限为 300px。
    const [preferredSidebarWidth] = useState(() => {
        return Math.min(300, window.innerWidth / 4);
    });
    const [activeActivityId, setActiveActivityId] = useState<string | undefined>(
        activityRegistrations[0]?.id,
    );
    const [sidebarVisible, setSidebarVisible] = useState(activityRegistrations.length > 0);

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
            throw new Error(`未注册的工作区编辑器：${id}`);
        }

        if (!openEditorIds.includes(id)) {
            setOpenEditorIds([...openEditorIds, id]);
        }

        setActiveEditorId(id);
    }

    // 移除指定编辑器标签；关闭当前标签时切换到相邻的已打开标签。
    function closeEditor(id: string): void {
        const closingIndex = openEditorIds.indexOf(id);

        if (closingIndex < 0) {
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
    }

    // 让唯一的前置窗口显示指定注册项，已有内容时直接替换。
    function openFrontWindow(id: string): void {
        const exists = frontWindowRegistrations.some((registration) => {
            return registration.id === id;
        });

        if (!exists) {
            throw new Error(`未注册的前置窗口：${id}`);
        }

        setFrontWindowId(id);
    }

    // 清空当前前置窗口 id，使浮层及其内容一起卸载。
    function closeFrontWindow(): void {
        setFrontWindowId(null);
    }

    const activeActivity = activityRegistrations.find((registration) => {
        return registration.id === activeActivityId;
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
                    {activityRegistrations.map((registration) => {
                        const isActive = sidebarVisible && registration.id === activeActivityId;

                        // 再次点击当前入口收起侧边栏，点击其他入口直接切换面板。
                        function selectActivity(): void {
                            setActiveActivityId(registration.id);
                            setSidebarVisible(!isActive);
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
                                onClick={selectActivity}
                            >
                                {registration.icon}
                            </button>
                        );
                    })}
                </nav>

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
                            {activeActivity?.sidebar}
                        </aside>
                    </Allotment.Pane>
                    <Allotment.Pane minSize={minimumEditorWidth}>
                        <main className="workspace-editor-area">
                            <div className="workspace-editor-tabs">
                                {openEditorIds.map((id) => {
                                    const isActive = id === activeEditorId;

                                    // 标签主体用于切换当前显示的编辑器。
                                    function selectEditor(): void {
                                        setActiveEditorId(id);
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

                        return (
                            <button
                                key={registration.id}
                                type="button"
                                className="workspace-status-item"
                                onClick={registration.onClick}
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
        throw new Error("useWorkspace 必须在 Workspace 内使用");
    }

    return context;
}
