import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "./index.css";
import App from "./App";
import { AppProvider } from "./context/AppContext";
import { resolveStartupRestoration } from "./utils/routeRestoration";
import { initRoutePreloader } from "./utils/routePreloader";
import { initViewportInsets } from "./hooks/useViewportInsets";
import { registerSW } from "virtual:pwa-register";

// Initialize instant speculative hover, touch and idle preloader
initRoutePreloader();
initViewportInsets();

// Register PWA service worker smoothly without competing for initial startup CPU
if (typeof window !== "undefined") {
  const registerPWA = () => {
    const updateSW = registerSW({
      onNeedRefresh() {
        console.log("[PWA] New content available, updating service worker...");
        updateSW(true);
      },
      onOfflineReady() {
        console.log("[PWA] Stiknex is cached and ready to work completely offline.");
      },
      onRegisterError(error) {
        console.warn("[PWA] Service worker registration failed:", error);
      }
    });

    if (navigator.storage && navigator.storage.persist) {
      navigator.storage.persist().catch(() => {});
    }
  };

  if (document.readyState === "complete") {
    setTimeout(registerPWA, 1500);
  } else {
    window.addEventListener("load", () => setTimeout(registerPWA, 1500));
  }
}

// Automatically reload if a Vite dynamic import chunk fails (e.g. after a new deployment)
window.addEventListener('vite:preloadError', (event) => {
  window.location.reload();
});
window.addEventListener('error', (e) => {
  if (e.message && e.message.includes('Failed to fetch dynamically imported module')) {
    window.location.reload();
  }
});

// Store PWA install prompt
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  window.deferredPWA = e;
});

// Synchronous restoration before BrowserRouter mounts — eliminates homepage flash on PWA / app cold start
resolveStartupRestoration();

createRoot(document.getElementById("root")).render(
  <AppProvider>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </AppProvider>
);

// Dismiss initial handwriting signature loader smoothly
requestAnimationFrame(() => {
  const loader = document.getElementById("initial-signature-loader");
  if (loader) {
    loader.style.transition = "opacity 0.25s ease-out";
    loader.style.opacity = "0";
    loader.style.pointerEvents = "none";
    setTimeout(() => {
      loader.remove();
    }, 280);
  }
});