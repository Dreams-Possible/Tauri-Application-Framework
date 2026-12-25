// 编辑区管理标签交互和视图显隐，关闭标签时才卸载对应视图。
import { useI18n } from "../framework/i18n";

import {
    Editor,
    getEditorView,
} from "./editor";
import "./editorArea.css";

// 只有编辑区订阅标签切换，打开前置窗口不需要重新构建标签列表。
export function EditorArea() {
    const { translate } = useI18n();
    const {
        openEditorIds,
        activeEditorId,
    } = Editor.useEditors();

    // 标签的选择和关闭与应用回调共用同一组编辑器操作。
    function renderTab(id: string) {
        const isActive = id === activeEditorId;

        // 标签主体用于切换当前显示的编辑器。
        function selectEditor(): void {
            Editor.open(id);
        }

        // 标签末尾按钮只关闭当前这一项编辑器。
        function closeCurrentEditor(): void {
            Editor.close(id);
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
    }

    // 按编辑器编号保留各自的视图，切换时禁用非活动视图的交互，关闭标签才卸载。
    function renderEditorView(id: string) {
        return (
            <section
                key={id}
                className="workspace-editor-view"
                inert={id !== activeEditorId}
            >
                {getEditorView(id)}
            </section>
        );
    }

    return (
        <main className="workspace-editor-area">
            <div className="workspace-editor-tabs">
                {openEditorIds.map(renderTab)}
            </div>
            {openEditorIds.map(renderEditorView)}
        </main>
    );
}
