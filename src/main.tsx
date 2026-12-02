import React from "react";
import ReactDOM from "react-dom/client";
import "./styles/app.css";
import { App } from "./App";
import "./modules/extend";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

// PWA: registra o service worker para funcionar offline e permitir instalação.
if (import.meta.env.VITE_PWA && "serviceWorker" in navigator && window.isSecureContext) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
}
