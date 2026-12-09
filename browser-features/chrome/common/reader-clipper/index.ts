/* -*- indent-tabs-mode: nil; js-indent-level: 2 -*-
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

import { render } from "@nora/solid-xul";
import { createRoot, getOwner, onCleanup, runWithOwner } from "solid-js";
import {
  noraComponent,
  NoraComponentBase,
} from "#features-chrome/utils/base.ts";
import {
  activeArticle,
  clipActiveTabToNotes,
  closeReaderMode,
  openReaderModeForActiveTab,
} from "./reader-service.ts";

@noraComponent(import.meta.hot)
export default class ReaderClipper extends NoraComponentBase {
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
    let removeListeners: (() => void) | null = null;
    const renderDisposers: Array<() => void> = [];

    const cleanup = () => {
      if (disposed) return;
      disposed = true;
      closeReaderMode();
      for (const disposeRender of renderDisposers) {
        try {
          disposeRender();
        } catch {
          // Ignore render disposal errors
        }
      }
      renderDisposers.length = 0;
      removeListeners?.();
      removeListeners = null;
      styleEl?.remove();
      styleEl = null;
      globalThis.removeEventListener?.("unload", cleanup);
    };

    globalThis.addEventListener?.("unload", cleanup, { once: true });
    onCleanup(cleanup);

    globalThis.SessionStore?.promiseInitialized?.then(async () => {
      if (disposed || (globalThis as unknown as { closed?: boolean }).closed) {
        return;
      }
      const [
        { ReaderClipperButton },
        { ReaderClipperPanel },
        { ReaderModeOverlay },
        { default: style },
      ] = await Promise.all([
        import("./reader-button.tsx"),
        import("./reader-panel.tsx"),
        import("./reader-overlay.tsx"),
        import("./style.css?inline"),
      ]);
      if (disposed || (globalThis as unknown as { closed?: boolean }).closed) {
        return;
      }

      styleEl = document?.createElement("style") ?? null;
      if (styleEl) {
        styleEl.textContent = style;
        document?.head?.appendChild(styleEl);
      }

      const mount = () => {
        const mainPopupSet = document?.getElementById("mainPopupSet");
        if (mainPopupSet) {
          const disposePanel = render(ReaderClipperPanel, mainPopupSet);
          if (typeof disposePanel === "function") {
            renderDisposers.push(disposePanel);
          }
        }
        const starButtonBox = document?.getElementById("star-button-box");
        if (starButtonBox && starButtonBox.parentElement) {
          const disposeBtn = render(
            ReaderClipperButton,
            starButtonBox.parentElement,
            { marker: starButtonBox },
          );
          if (typeof disposeBtn === "function") {
            renderDisposers.push(disposeBtn);
          }
        }
        const browserBox =
          document?.getElementById("appcontent") ??
          document?.getElementById("browser");
        if (browserBox) {
          const disposeOverlay = render(ReaderModeOverlay, browserBox);
          if (typeof disposeOverlay === "function") {
            renderDisposers.push(disposeOverlay);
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

      // Close overlay on tab switch and wire Alt+Shift+R (Reader) / Alt+Shift+C (Clip)
      // deno-lint-ignore no-explicit-any
      const gBrowser = (globalThis as any).gBrowser;
      const onTabSelect = () => {
        if (activeArticle()) closeReaderMode();
      };
      const onWindowKeyDown = (e: KeyboardEvent) => {
        if (e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey) {
          if (e.code === "KeyR") {
            e.preventDefault();
            if (activeArticle()) closeReaderMode();
            else openReaderModeForActiveTab();
          } else if (e.code === "KeyC") {
            e.preventDefault();
            clipActiveTabToNotes();
          }
        } else if (e.key === "Escape" && activeArticle()) {
          e.preventDefault();
          closeReaderMode();
        }
      };
      gBrowser?.tabContainer?.addEventListener("TabSelect", onTabSelect);
      globalThis.addEventListener("keydown", onWindowKeyDown);
      removeListeners = () => {
        gBrowser?.tabContainer?.removeEventListener("TabSelect", onTabSelect);
        globalThis.removeEventListener("keydown", onWindowKeyDown);
      };
    });
  }
}
