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
  broadcastSmartDarkModeToAllTabs,
  SMART_DARK_PREFS,
} from "./dark-mode-state.ts";

@noraComponent(import.meta.hot)
export default class SmartDarkMode extends NoraComponentBase {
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
    const renderDisposers: Array<() => void> = [];

    const prefObserver = {
      observe() {
        broadcastSmartDarkModeToAllTabs();
      },
    };

    const cleanup = () => {
      if (disposed) return;
      disposed = true;
      for (const disposeRender of renderDisposers) {
        try {
          disposeRender();
        } catch {
          // Ignore render disposal errors
        }
      }
      renderDisposers.length = 0;
      try {
        Services.prefs.removeObserver(SMART_DARK_PREFS.branch, prefObserver);
      } catch {
        // Ignore if not registered
      }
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
        { SmartDarkModeButton },
        { SmartDarkModePanel },
        { default: style },
      ] = await Promise.all([
        import("./dark-mode-button.tsx"),
        import("./dark-mode-panel.tsx"),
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

      try {
        Services.prefs.addObserver(SMART_DARK_PREFS.branch, prefObserver);
      } catch {
        // Ignore if prefs unavailable
      }

      const mount = () => {
        const mainPopupSet = document?.getElementById("mainPopupSet");
        if (mainPopupSet) {
          const disposePanel = render(SmartDarkModePanel, mainPopupSet);
          if (typeof disposePanel === "function") {
            renderDisposers.push(disposePanel);
          }
        }
        const starButtonBox = document?.getElementById("star-button-box");
        if (starButtonBox && starButtonBox.parentElement) {
          const disposeBtn = render(
            SmartDarkModeButton,
            starButtonBox.parentElement,
            { marker: starButtonBox },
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

      broadcastSmartDarkModeToAllTabs();
    });
  }
}
