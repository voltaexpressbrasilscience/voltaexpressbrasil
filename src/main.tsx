import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { adiantarHome } from "@/lib/abertura-da-home";

adiantarHome(window.location.pathname, () => import("./pages/Index"));

createRoot(document.getElementById("root")!).render(<App />);
