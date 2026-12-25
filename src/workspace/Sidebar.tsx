// 侧边栏渲染选中活动的内容，窗格宽度和显隐由工作区布局控制。
import { getActivitySidebar } from "./activity";
import "./sidebar.css";

// 首个活动注册前没有选中的面板。
interface SidebarProps {
    activeId: string | undefined;
}

// 收起时保留当前内容，切换活动才替换面板。
export function Sidebar(props: SidebarProps) {
    return (
        <aside className="workspace-sidebar">
            {getActivitySidebar(props.activeId)}
        </aside>
    );
}
