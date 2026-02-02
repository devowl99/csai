import { createRoot } from "react-dom/client";
import App from "./app/App.tsx";
import { DevModeIndicator } from "./app/components/DevModeIndicator";
import "./styles/index.css";

createRoot(document.getElementById("root")!).render(
  <>
    <App />
    <DevModeIndicator />
  </>
);
