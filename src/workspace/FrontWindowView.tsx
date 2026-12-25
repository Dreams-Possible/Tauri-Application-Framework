// 在工作区上方显示当前前置窗口的标题、关闭按钮与内容。
import { X } from "lucide-react";

import { useI18n } from "../framework/i18n";

import { FrontWindow } from "./frontWindow";
import "./frontWindow.css";

// 仅在有活动前置窗口时挂载对应内容。
export function FrontWindowView() {
    const { translate } = useI18n();
    const activeFrontWindow = FrontWindow.useFrontWindow();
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
                        onClick={FrontWindow.close}
                    >
                        <X
                            size={16}
                            aria-hidden={true}
                        />
                    </button>
                </header>
                <div className="workspace-front-window-content">
                    {activeFrontWindow.view}
                </div>
            </section>
        </div>
    );
}
