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

const [isActive, setIsActive] = createSignal(true);
export const isAdShieldActive = isActive;

export function toggleAdShield(): void {
  const current = isActive();
  const next = !current;
  setIsActive(next);
  try {
    Services.prefs.setBoolPref("floorp.adshield.enabled", next);
    // Also toggle gecko tracking protection accordingly
    Services.prefs.setBoolPref("privacy.trackingprotection.enabled", next);
  } catch (error) {
    console.debug("[AdShield] Preference sync skipped:", error);
  }
}

@noraComponent(import.meta.hot)
export default class AdShield extends NoraComponentBase {
  init(): void {
    const rootEl = document?.documentElement;
    if (
      rootEl?.hasAttribute("taskbartab") ||
      (rootEl?.getAttribute("windowclass") || "").startsWith("floorp-")
    ) {
      return;
    }
    try {
      const prefActive = Services.prefs.getBoolPref("floorp.adshield.enabled", true);
      setIsActive(prefActive);
    } catch {
      setIsActive(true);
    }

    const owner = getOwner();
    let disposed = false;
    let styleEl: HTMLStyleElement | null = null;
    let removeTabListener: (() => void) | null = null;
    const renderDisposers: Array<() => void> = [];

    const cleanup = () => {
      if (disposed) return;
      disposed = true;
      for (const disposeRender of renderDisposers) {
        try {
          disposeRender();
        } catch (error) {
          console.debug("[AdShield] Render disposer skipped:", error);
        }
      }
      renderDisposers.length = 0;
      removeTabListener?.();
      removeTabListener = null;
      styleEl?.remove();
      styleEl = null;
      globalThis.removeEventListener?.("unload", cleanup);
    };
    globalThis.addEventListener?.("unload", cleanup, { once: true });
    onCleanup(cleanup);

    // Defer UI and cosmetic filter module loading until SessionStore is ready so
    // short-lived and non-standard windows do not allocate unused Solid/CSS trees.
    globalThis.SessionStore?.promiseInitialized?.then(async () => {
      if (disposed || (globalThis as unknown as { closed?: boolean }).closed) {
        return;
      }
      const [
        { AdShieldPageActionButton },
        { AdShieldPanel },
        { injectCosmeticFilters },
        { default: style },
      ] = await Promise.all([
        import("./ad-shield-button.tsx"),
        import("./ad-shield-panel.tsx"),
        import("./ad-rules.ts"),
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
          const disposePanel = render(AdShieldPanel, mainPopupSet);
          if (typeof disposePanel === "function") {
            renderDisposers.push(disposePanel);
          }
        }
        const starButtonBox = document?.getElementById("star-button-box");
        if (starButtonBox && starButtonBox.parentElement) {
          const disposeBtn = render(
            AdShieldPageActionButton,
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

      removeTabListener = this.setupContentFilterObserver(injectCosmeticFilters);
    });
  }

  private setupContentFilterObserver(
    injectCosmeticFilters: (doc: Document) => void,
  ): (() => void) | null {
    try {
      const gBrowser = (globalThis as unknown as { gBrowser?: { tabContainer?: Element; selectedBrowser?: { contentDocument?: Document } } }).gBrowser;
      if (!gBrowser?.tabContainer) return null;

      const applyCurrentTabFilters = () => {
        if (!isActive()) return;
        try {
          const doc = gBrowser.selectedBrowser?.contentDocument;
          if (doc) injectCosmeticFilters(doc);
        } catch {
          // Cross-process content handled safely
        }
      };

      gBrowser.tabContainer.addEventListener("TabSelect", applyCurrentTabFilters);
      applyCurrentTabFilters();
      return () => {
        gBrowser.tabContainer?.removeEventListener("TabSelect", applyCurrentTabFilters);
      };
    } catch {
      return null;
    }
  }
}
