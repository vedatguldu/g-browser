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
import type { GBrowserLike, MediaItem } from "./media-detector.ts";

const [mediaItems, setMediaItems] = createSignal<MediaItem[]>([]);
export const detectedMediaItems = mediaItems;

type MediaDetectorModule = typeof import("./media-detector.ts");
type FFmpegStudioModule = typeof import("./ffmpeg-studio.ts");
let loadedDetector: MediaDetectorModule | null = null;
let loadedStudio: FFmpegStudioModule | null = null;

function currentGBrowser(): GBrowserLike | null {
  return (globalThis as unknown as { gBrowser?: GBrowserLike }).gBrowser ?? null;
}

export function scanCurrentTabMedia(): void {
  if (!loadedDetector) {
    setMediaItems([]);
    return;
  }
  if (!Services.prefs.getBoolPref("floorp.mediadownloader.enabled", true)) {
    setMediaItems([]);
    return;
  }
  const gb = currentGBrowser();
  // Also query DOM <video>/<audio> elements via our content actor if available
  const selectedBrowser = gb?.selectedBrowser as unknown as {
    browserId?: number;
    browsingContext?: {
      currentWindowGlobal?: {
        getActor?: (name: string) => {
          sendQuery?: (msg: string) => Promise<unknown>;
        };
      };
    };
  } | undefined;
  try {
    const actor =
      selectedBrowser?.browsingContext?.currentWindowGlobal?.getActor?.(
        "NRPageAssist",
      );
    actor?.sendQuery?.("PageAssist:CollectDomMedia")?.then((res) => {
      if (Array.isArray(res) && res.length > 0 && gb && selectedBrowser) {
        loadedDetector?.ingestDomMediaUrls(selectedBrowser, gb, res as string[]);
      }
    }).catch(() => {});
  } catch {
    // Actor is only instantiated on http/https content frames
  }
  setMediaItems([...loadedDetector.getMediaItemsForActiveTab(gb)]);
}

export function clearActiveTabMedia(): void {
  const browserId = currentGBrowser()?.selectedBrowser?.browserId;
  if (browserId && loadedDetector) {
    loadedDetector.clearMediaForTab(browserId);
    setMediaItems([]);
  }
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

    globalThis.SessionStore?.promiseInitialized?.then(async () => {
      if (disposed || (globalThis as unknown as { closed?: boolean }).closed) {
        return;
      }
      const [
        detectorMod,
        studioMod,
        { MediaDownloaderPageActionButton },
        { MediaDownloaderPanel },
        { default: style },
      ] = await Promise.all([
        import("./media-detector.ts"),
        import("./ffmpeg-studio.ts"),
        import("./media-downloader-button.tsx"),
        import("./media-downloader-panel.tsx"),
        import("./style.css?inline"),
      ]);
      if (disposed || (globalThis as unknown as { closed?: boolean }).closed) {
        return;
      }

      loadedDetector = detectorMod;
      loadedStudio = studioMod;
      styleEl = document?.createElement("style") ?? null;
      if (styleEl) {
        styleEl.textContent = style;
        document?.head?.appendChild(styleEl);
      }

      const gb = currentGBrowser();
      detectorMod.registerMediaWindow(gb);
      this.removeUpdateListener = detectorMod.addMediaUpdateListener(
        (updatedBrowserId) => {
          const activeId = currentGBrowser()?.selectedBrowser?.browserId;
          if (!updatedBrowserId || updatedBrowserId === activeId) {
            setMediaItems([
              ...detectorMod.getMediaItemsForActiveTab(currentGBrowser()),
            ]);
          }
        },
      );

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
    loadedStudio?.destroyFFmpegStudio();
    loadedStudio = null;
    loadedDetector?.unregisterMediaWindow(currentGBrowser());
    loadedDetector = null;
    setMediaItems([]);
  }

  private setupTabListeners(
    detectorMod: MediaDetectorModule,
  ): (() => void) | null {
    // deno-lint-ignore no-explicit-any
    const gBrowser = (globalThis as any).gBrowser;
    if (!gBrowser?.tabContainer) {
      console.warn(
        "[MediaDownloader] gBrowser.tabContainer unavailable; tab listeners not installed",
      );
      return null;
    }

    const onTabSelect = () => {
      if (
        !Services.prefs.getBoolPref("floorp.mediadownloader.auto_scan", true)
      ) {
        return;
      }
      scanCurrentTabMedia();
    };

    const onTabClose = (event: Event) => {
      // deno-lint-ignore no-explicit-any
      const closedTab = (event as any)?.target;
      const closedBrowserId = closedTab?.linkedBrowser?.browserId;
      if (closedBrowserId) {
        detectorMod.clearMediaForTab(closedBrowserId);
      }
    };

    gBrowser.tabContainer.addEventListener("TabSelect", onTabSelect);
    gBrowser.tabContainer.addEventListener("TabClose", onTabClose);

    const progressListener = {
      onLocationChange: (
        browser: { browserId?: number },
        webProgress: { isTopLevel?: boolean },
        _request: unknown,
        location: { spec?: string } | null,
        flags: number,
      ) => {
        if (!webProgress?.isTopLevel) return;
        const sameDocumentFlag =
          Ci.nsIWebProgressListener.LOCATION_CHANGE_SAME_DOCUMENT ?? 1;
        const isSameDoc = Boolean(flags & sameDocumentFlag);
        if (browser?.browserId) {
          detectorMod.handleTabNavigation(
            browser.browserId,
            location?.spec,
            isSameDoc,
          );
        }
        scanCurrentTabMedia();
      },
    };
    gBrowser.addTabsProgressListener(progressListener);

    scanCurrentTabMedia();
    return () => {
      gBrowser.tabContainer?.removeEventListener("TabSelect", onTabSelect);
      gBrowser.tabContainer?.removeEventListener("TabClose", onTabClose);
      gBrowser.removeTabsProgressListener?.(progressListener);
    };
  }
}
