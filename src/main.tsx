import React, { lazy, Suspense } from "react";
import ReactDOM from "react-dom/client";
import "./index.css";
import "./styles/components/index.css";
import "./styles/themes/load";
import "./styles/platform-windows.css";
import "./styles/platform-macos.css";
import "./styles/components/pin-sticker.css";
import "./styles/embed.css";
import { installBrowserAcceleratorBlocker } from "./shared/lib/blockBrowserAccelerators";
import { applyEmbedBootstrap, isEmbedded } from "./web/embed";
import { installThemeBridge } from "./web/theme-bridge";
import ErrorBoundary from "./shared/components/ErrorBoundary";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { isTauriRuntime } from "./shared/lib/tauriRuntime";

// Suppress Chromium/WebView browser accelerators in every window (main, preview, settings…).
installBrowserAcceleratorBlocker();

const params = new URLSearchParams(window.location.search);
const isCompactPreview = params.get("window") === "compact-preview";
const isPinSticker = params.get("window") === "pin-sticker";
const RootComponent = isCompactPreview
  ? lazy(() => import("./features/clipboard/components/CompactPreviewWindow"))
  : isPinSticker
    ? lazy(() => import("./features/clipboard/components/PinStickerWindow"))
    : lazy(() => import("./App"));
const isMacPlatform =
  /Mac|iPhone|iPad|iPod/i.test(navigator.userAgent) || /Mac/i.test(navigator.platform);

if (isPinSticker) {
  document.documentElement.classList.add("window-pin-sticker");
  document.body.classList.add("window-pin-sticker");
}

if (isMacPlatform) {
  document.documentElement.classList.add("platform-macos");
  document.body.classList.add("platform-macos");
} else {
  document.documentElement.classList.add("platform-windows");
  document.body.classList.add("platform-windows");
}

// `?embed=1`: this page is the iframe tab inside JNClub. Do it before render so
// the first frame already has the host's light/dark mode (no flash), and start
// listening for token updates from the shell.
applyEmbedBootstrap();
installThemeBridge();

const root = ReactDOM.createRoot(document.getElementById("root") as HTMLElement);
root.render(
  <React.StrictMode>
    <ErrorBoundary>
      <Suspense fallback={null}>
        <RootComponent />
      </Suspense>
    </ErrorBoundary>
  </React.StrictMode>,
);

// Light mode is about to drop this page. Unmount first so every effect cleanup
// unregisters its Tauri event listener; Tauri keeps them across reloads
// otherwise. Rust waits for the ack (or gives up after a second).
if (!isCompactPreview && !isPinSticker && isTauriRuntime()) {
  const offRelease = listen("light-mode-release", async () => {
    root.unmount();
    (await offRelease)();
    // Let the unlisten calls from the cleanups go out before Rust navigates.
    await new Promise((resolve) => setTimeout(resolve, 100));
    await invoke("main_ui_released").catch(() => {});
  });
}

// Web build only: install the offline shell and ask the browser not to evict
// the history under storage pressure. Guarded by a compile-time flag so the
// desktop bundle never pulls the service worker in.
// Embedded in JNClub: the shell already owns a service worker on this origin.
// A second one nested under it only serves stale bundles after a deploy.
if (__WEB_TARGET__ && !isEmbedded()) {
  void import("./web/pwa")
    .then(({ registerServiceWorker, requestPersistentStorage }) => {
      registerServiceWorker();
      void requestPersistentStorage();
    })
    .catch((error) => console.warn("[web] PWA module failed to load", error));
}
