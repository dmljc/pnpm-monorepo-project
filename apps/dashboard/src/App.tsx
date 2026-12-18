import Single from "./pages/Single";
import Multiple from "./pages/Multiple";

export default function App() {
    const path = window.location.pathname.replace(/\/$/, "");
    if (path === "/single") return <Single />;
    if (path === "/multiple" || !path) return <Multiple />;
    return <p>页面不存在，请访问 /single 或 /multiple。</p>;
}
