import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { keepPopupOpenWhileSelectingText } from "./lib/keepPopupOpenWhileSelectingText";
import { applyOfficeTheme, readOfficeTheme } from "./lib/officeTheme";

applyOfficeTheme(readOfficeTheme());

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  void navigator.serviceWorker.register("/sw.js");
}

keepPopupOpenWhileSelectingText();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
