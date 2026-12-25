// 汇总工作区公共接口，初始化文件操作并组装各个界面区域。
import {
    useEffect,
    useRef,
    useState,
} from "react";
import { Allotment } from "allotment";
import "allotment/dist/style.css";

import { Log } from "../base/log";
import { useI18n } from "../framework/i18n";
import { useShortcut } from "../framework/shortcut";

import { Activity } from "./activity";
import { ActivityBar } from "./ActivityBar";
import { ContextMenuView } from "./ContextMenuView";
import { EditorArea } from "./EditorArea";
import {
    closeFile,
    createFile,
    fileShortcuts,
    openFile,
    saveFile,
    saveFileAs,
} from "./fileActions";
import { FrontWindowView } from "./FrontWindowView";
import "./messages";
import type { Translate } from "./messages";
import { trackRecentFiles } from "./recentFiles";
import { Sidebar } from "./Sidebar";
import { StatusBar } from "./StatusBar";
import {
    registerMenu,
    TitleBar,
} from "./TitleBar";
import { useWindowCloseGuard } from "./windowActions";
import "./workspace.css";

const log = Log.forModule("workspace");

export type { DocumentLocation } from "../platform";
export type {
    ActivityRegistration,
    ActivityState,
    BottomActivityMenuItem,
    BottomActivityRegistration,
} from "./activity";
export { ContextMenu } from "./contextMenu";
export type { MenuItem } from "./MenuItems";
export {
    initializeWorkspace,
    WorkspaceConfig,
} from "./workspaceConfig";
export { RecentFiles } from "./recentFiles";
export {
    Activity,
    createFile,
    fileShortcuts,
    openFile,
    registerMenu,
};
export { Editor } from "./editor";
export { FrontWindow } from "./frontWindow";
export { registerStatus } from "./StatusBar";
export type { StatusRegistration } from "./StatusBar";
export { SpaceFile } from "./spaceFile";
export type { FileFormat } from "./spaceFile";
export { registerAppIcon } from "./TitleBar";
export type { MenuRegistration } from "./TitleBar";
export type { EditorState } from "./editor";
export type { ViewRegistration } from "./viewStore";
export type { Translate } from "./messages";

// 侧边栏最小宽度来自 VS Code sidebar/sidebarPart.ts 中的 minimumWidth。
const minimumSidebarWidth = 170;

// 编辑器最小宽度来自 VS Code editor/editor.ts 中的 DEFAULT_EDITOR_MIN_DIMENSIONS.width。
const minimumEditorWidth = 220;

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

// 工作区挂载期间，文件快捷键与标题栏菜单共用相同的操作。
function useFileShortcuts() {
    const { translate } = useI18n();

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
}

// 拖动第一个窗格的分隔条时，收起侧边栏或恢复当前活动。
function handlePaneVisibility(
    index: number,
    visible: boolean,
): void {
    if (index !== 0) {
        return;
    }
    if (!visible) {
        Activity.close();
        return;
    }
    const id = Activity.read().activeId;
    if (id !== undefined) {
        Activity.open(id);
    }
}

// 工作区只控制分栏布局，各区域自行渲染注册的内容。
export function Workspace() {
    useFileShortcuts();
    useWindowCloseGuard();
    useEffect(
        trackRecentFiles,
        [],
    );
    const initialized = useRef(false);

    // 只在首次完成挂载后记录初始化，避免开发模式重复执行副作用时重复报告。
    useEffect(function logWorkspaceReady() {
        if (!initialized.current) {
            initialized.current = true;
            log.info("工作区初始化完成");
        }
    }, []);

    // 参考 VS Code layout.ts，首次布局取窗口宽度的四分之一，上限为 300px。
    const [preferredSidebarWidth] = useState(function initialSidebarWidth() {
        return Math.min(
            300,
            window.innerWidth / 4,
        );
    });
    const {
        activeId,
        sidebarVisible,
    } = Activity.useActivity();

    return (
        <div
            className="workspace"
            data-sidebar-visible={sidebarVisible}
        >
            <TitleBar />
            <ActivityBar
                activeId={activeId}
                sidebarVisible={sidebarVisible}
            />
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
                    <Sidebar activeId={activeId} />
                </Allotment.Pane>
                <Allotment.Pane minSize={minimumEditorWidth}>
                    <EditorArea />
                </Allotment.Pane>
            </Allotment>
            <StatusBar />
            <FrontWindowView />
            <ContextMenuView />
        </div>
    );
}
