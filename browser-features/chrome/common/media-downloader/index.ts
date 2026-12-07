/* -*- indent-tabs-mode: nil; js-indent-level: 2 -*-
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

import { render } from "@nora/solid-xul";
import {
  createRoot,
  createSignal,
  getOwner,
  onCleanup,
  runWithOwner,
} from "solid-js";
import {
  noraComponent,
  NoraComponentBase,
} from "#features-chrome/utils/base.ts";
import type { MediaItem } from "./media-detector.ts";

const [mediaItems, setMediaItems] = createSignal<MediaItem[]>([]);
export const detectedMediaItems = mediaItems;

type MediaDetectorModule = typeof import("./media-detector.ts");
let loadedDetector: MediaDetectorModule | null = null;

export function scanCurrentTabMedia(): void {
  if (!loadedDetector) {
    setMediaItems([]);
    return;
  }
  if (!Services.prefs.getBoolPref("floorp.mediadownloader.enabled", true)) {
    setMediaItems([]);
    return;
  }
  // The detector mutates its per-tab list in place; pass a fresh array so the
  // Solid signal sees a new value and the panel re-renders.
  setMediaItems([...loadedDetector.getMediaItemsForActiveTab()]);
}

@noraComponent(import.meta.hot)
export default class MediaDownloader extends NoraComponentBase {
  private removeUpdateListener: (() => void) | null = null;

  init(): void {
    const rootEl = document?.documentElement;
    if (
      rootEl?.hasAttribute("taskbartab") ||
      (rootEl?.getAttribute("windowclass") || "").startsWith("floorp-")
    ) {
      return;
    }

    const owner = getOwner();
    let disposed = false;
    let styleEl: HTMLStyleElement | null = null;
    let removeTabListeners: (() => void) | null = null;
    const renderDisposers: Array<() => void> = [];

    const cleanup = () => {
      if (disposed) return;
      disposed = true;
      for (const disposeRender of renderDisposers) {
        try {
          disposeRender();
        } catch (error) {
          console.debug("[MediaDownloader] Render disposer skipped:", error);
        }
      }
      renderDisposers.length = 0;
      removeTabListeners?.();
      removeTabListeners = null;
      styleEl?.remove();
      styleEl = null;
      this.destroy();
      globalThis.removeEventListener?.("unload", cleanup);
    };
    globalThis.addEventListener?.("unload", cleanup, { once: true });
    onCleanup(cleanup);

    // Defer UI, CSS, and HTTP detector loading until SessionStore is ready so
    // short-lived/PWA windows never allocate unused module graphs or observers.
    globalThis.SessionStore?.promiseInitialized?.then(async () => {
      if (disposed || (globalThis as unknown as { closed?: boolean }).closed) {
        return;
      }
      const [
        detectorMod,
        { MediaDownloaderPageActionButton },
        { MediaDownloaderPanel },
        { default: style },
      ] = await Promise.all([
        import("./media-detector.ts"),
        import("./media-downloader-button.tsx"),
        import("./media-downloader-panel.tsx"),
        import("./style.css?inline"),
      ]);
      if (disposed || (globalThis as unknown as { closed?: boolean }).closed) {
        return;
      }

      loadedDetector = detectorMod;
      styleEl = document?.createElement("style") ?? null;
      if (styleEl) {
        styleEl.textContent = style;
        document?.head?.appendChild(styleEl);
      }

      detectorMod.startMediaObserver();
      this.removeUpdateListener = detectorMod.addMediaUpdateListener(() => {
        scanCurrentTabMedia();
      });

      const mount = () => {
        const mainPopupSet = document?.getElementById("mainPopupSet");
        if (mainPopupSet) {
          const disposePanel = render(MediaDownloaderPanel, mainPopupSet);
          if (typeof disposePanel === "function") {
            renderDisposers.push(disposePanel);
          }
        }
        const starButtonBox = document?.getElementById("star-button-box");
        if (starButtonBox && starButtonBox.parentElement) {
          const disposeBtn = render(
            MediaDownloaderPageActionButton,
            starButtonBox.parentElement,
            {
              marker: starButtonBox,
            },
          );
          if (typeof disposeBtn === "function") {
            renderDisposers.push(disposeBtn);
          }
        }
      };
      if (owner) {
        runWithOwner(owner, mount);
      } else {
        const disposeRoot = createRoot((dispose) => {
          mount();
          return dispose;
        });
        renderDisposers.push(disposeRoot);
      }

      removeTabListeners = this.setupTabListeners(detectorMod);
    });
  }

  destroy(): void {
    if (this.removeUpdateListener) {
      this.removeUpdateListener();
      this.removeUpdateListener = null;
    }
    loadedDetector?.stopMediaObserver();
    loadedDetector = null;
    setMediaItems([]);
  }

  private setupTabListeners(detectorMod: MediaDetectorModule): (() => void) | null {
    // deno-lint-ignore no-explicit-any
    const gBrowser = (globalThis as any).gBrowser;
    if (!gBrowser?.tabContainer) {
      console.warn("[MediaDownloader] gBrowser.tabContainer unavailable; tab listeners not installed");
      return null;
    }

    const onTabSelect = () => {
      if (!Services.prefs.getBoolPref("floorp.mediadownloader.auto_scan", true)) return;
      scanCurrentTabMedia();
    };
    gBrowser.tabContainer.addEventListener("TabSelect", onTabSelect);

    // A new top-level page means the previous page's media is gone.
    const progressListener = {
      onLocationChange: (
        browser: { browserId?: number },
        webProgress: { isTopLevel?: boolean },
        _request: unknown,
        _location: unknown,
        flags: number,
      ) => {
        if (!webProgress?.isTopLevel) return;
        const sameDocumentFlag =
          Ci.nsIWebProgressListener.LOCATION_CHANGE_SAME_DOCUMENT ?? 1;
        if (flags & sameDocumentFlag) return;
        if (browser?.browserId) detectorMod.clearMediaForTab(browser.browserId);
        scanCurrentTabMedia();
      },
    };
    gBrowser.addTabsProgressListener(progressListener);

    scanCurrentTabMedia();
    return () => {
      gBrowser.tabContainer?.removeEventListener("TabSelect", onTabSelect);
      gBrowser.removeTabsProgressListener?.(progressListener);
    };
  }
}
