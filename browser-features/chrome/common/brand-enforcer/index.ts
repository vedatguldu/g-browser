/* -*- indent-tabs-mode: nil; js-indent-level: 2 -*-
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

import { onCleanup } from "solid-js";
import { noraComponent, NoraComponentBase } from "#features-chrome/utils/base";

const SANITIZE_TAGS = new Set([
  "menu",
  "menuitem",
  "toolbarbutton",
  "panelview",
  "label",
  "description",
  "button",
  "h1",
  "h2",
  "h3",
]);

@noraComponent(import.meta.hot)
export default class BrandEnforcer extends NoraComponentBase {
  init() {
    const doc = typeof document !== "undefined" ? document : null;
    if (!doc) return;
    const rootEl = doc.documentElement;
    if (
      rootEl?.hasAttribute("taskbartab") ||
      (rootEl?.getAttribute("windowclass") || "").startsWith("floorp-")
    ) {
      return;
    }

    const timers = new Set<ReturnType<typeof setTimeout>>();
    const schedule = (fn: () => void, ms: number) => {
      const id = setTimeout(() => {
        timers.delete(id);
        fn();
      }, ms);
      timers.add(id);
    };

    const sanitizeBrandText = (value: string): string => {
      if (!value) return value;
      const lower = value.toLowerCase();
      if (
        !lower.includes("floorp") &&
        !lower.includes("ablaze") &&
        !lower.includes("firefox")
      ) {
        return value;
      }

      const out = value
        .replace(/\s*[—\-]\s*Ablaze\s+Floorp/gi, " — G-Browser")
        .replace(/\s*[—\-]\s*Floorp\s+Daylight/gi, " — G-Browser")
        .replace(/\s*[—\-]\s*Floorp/gi, " — G-Browser")
        .replace(/Ablaze\s+Floorp/gi, "G-Browser")
        .replace(/Floorp\s+Daylight/gi, "G-Browser")
        .replace(/Floorp\s+hakkında/gi, "G-Browser Hakkında")
        .replace(/Firefox\s+hakkında/gi, "G-Browser Hakkında")
        .replace(/About\s+Floorp/gi, "About G-Browser")
        .replace(/About\s+Firefox/gi, "About G-Browser")
        .replace(/Floorp'un/gi, "G-Browser'ın")
        .replace(/Floorp’un/gi, "G-Browser'ın")
        .replace(/Floorp'u/gi, "G-Browser'ı")
        .replace(/Floorp’u/gi, "G-Browser'ı")
        .replace(/Floorp'a/gi, "G-Browser'a")
        .replace(/Floorp’a/gi, "G-Browser'a")
        .replace(/Floorp'ta/gi, "G-Browser'da")
        .replace(/Floorp’ta/gi, "G-Browser'da")
        .replace(/Floorp'tan/gi, "G-Browser'dan")
        .replace(/Floorp’tan/gi, "G-Browser'dan")
        .replace(/Floorp/gi, "G-Browser")
        .replace(/Ablaze/gi, "G-Browser");

      return out;
    };

    const sanitizeElementAttributes = (el: Element) => {
      try {
        const id = el.id || "";
        // Specifically enforce the Help > About menu item and AppMenu About item
        if (
          id === "aboutName" ||
          id === "appMenu_aboutName" ||
          el.getAttribute("data-l10n-id") === "menu-about" ||
          el.getAttribute("data-l10n-id") === "appmenuitem-about"
        ) {
          const curLabel = el.getAttribute("label") || "";
          const isTr =
            curLabel.toLowerCase().includes("hakk") ||
            (doc.documentElement?.getAttribute("lang") || "")
              .toLowerCase()
              .startsWith("tr");
          const desiredLabel = isTr ? "G-Browser Hakkında" : "About G-Browser";
          if (curLabel !== desiredLabel) {
            el.setAttribute("label", desiredLabel);
          }
          if (isTr && el.getAttribute("accesskey") !== "H") {
            el.setAttribute("accesskey", "H");
          }
        }

        const attrs = [
          "label",
          "aria-label",
          "tooltiptext",
          "title",
          "value",
          "placeholder",
        ];
        for (const attr of attrs) {
          const val = el.getAttribute(attr);
          if (val) {
            const cleanVal = sanitizeBrandText(val);
            if (cleanVal !== val) {
              el.setAttribute(attr, cleanVal);
            }
          }
        }
      } catch (error) {
        console.debug("[BrandEnforcer] Element attribute sanitization skipped:", error);
      }
    };

    const sanitizeSubtree = (rootNode: ParentNode) => {
      try {
        if (rootNode instanceof Element) {
          sanitizeElementAttributes(rootNode);
        }
        const candidates = rootNode.querySelectorAll(
          "menu, menuitem, toolbarbutton, panelview, label, description, button, h1, h2, h3, [data-l10n-id='menu-about'], #aboutName",
        );
        for (const el of candidates) {
          sanitizeElementAttributes(el);
        }
      } catch (error) {
        console.debug("[BrandEnforcer] Subtree sanitization skipped:", error);
      }
    };

    const isPwaWindow = (): boolean => {
      const root = doc.documentElement;
      if (!root) return false;
      const winClass = root.getAttribute("windowclass") || "";
      const winType = root.getAttribute("windowtype") || "";
      return (
        root.hasAttribute("taskbartab") ||
        winClass.startsWith("floorp-") ||
        (winType !== "" && winType !== "navigator:browser")
      );
    };

    const sanitizeTitle = () => {
      try {
        if (isPwaWindow()) return;
        const root = doc.documentElement;
        if (root) {
          if (root.getAttribute("titlemodifier") !== "G-Browser") {
            root.setAttribute("titlemodifier", "G-Browser");
          }
          if (root.getAttribute("titlemenuseparator") !== " — ") {
            root.setAttribute("titlemenuseparator", " — ");
          }
          if (root.getAttribute("titlepreface") !== "") {
            root.setAttribute("titlepreface", "");
          }
        }

        const currentTitle = doc.title;
        if (currentTitle) {
          const cleanTitle = sanitizeBrandText(currentTitle);
          if (cleanTitle !== currentTitle) {
            doc.title = cleanTitle;
          }
        }
      } catch (error) {
        console.debug("[BrandEnforcer] Title sanitization skipped:", error);
      }
    };

    // Initial full pass
    sanitizeTitle();
    sanitizeSubtree(doc);
    schedule(() => sanitizeSubtree(doc), 300);
    schedule(() => sanitizeSubtree(doc), 1500);

    // Observe document <title> changes
    let titleObserver: MutationObserver | null = null;
    const titleEl = doc.querySelector("title");
    if (titleEl) {
      titleObserver = new MutationObserver(() => sanitizeTitle());
      titleObserver.observe(titleEl, {
        childList: true,
        characterData: true,
        subtree: true,
      });
    }

    // Hook popupshowing and ViewShowing so any menu or panel is sanitized before display
    const onPopupOrViewShowing = (ev: Event) => {
      const target = ev.target;
      if (target instanceof Element) {
        sanitizeSubtree(target);
      } else {
        sanitizeSubtree(doc);
      }
    };
    const onMenuBarActive = () => sanitizeSubtree(doc);

    doc.addEventListener("popupshowing", onPopupOrViewShowing, true);
    doc.addEventListener("popupshown", onPopupOrViewShowing, true);
    doc.addEventListener("ViewShowing", onPopupOrViewShowing, true);
    doc.addEventListener("DOMMenuBarActive", onMenuBarActive, true);

    // Observe attribute mutations on chrome UI controls (avoid heavy childList subtree walks)
    let domObserver: MutationObserver | null = null;
    if (doc.documentElement) {
      domObserver = new MutationObserver((mutations) => {
        for (const m of mutations) {
          if (m.type === "attributes" && m.target instanceof Element) {
            const tag = m.target.localName?.toLowerCase() || "";
            if (SANITIZE_TAGS.has(tag) || m.target.id === "aboutName" || m.target.id === "appMenu_aboutName") {
              sanitizeElementAttributes(m.target);
            }
          }
        }
      });
      domObserver.observe(doc.documentElement, {
        subtree: true,
        attributes: true,
        attributeFilter: ["label", "aria-label", "tooltiptext", "title"],
      });
    }

    // Hook tab selection
    const onTabSelect = () => {
      schedule(sanitizeTitle, 20);
      schedule(sanitizeTitle, 100);
    };
    let tabContainer: EventTarget | null = null;
    try {
      const gBrowser = (
        globalThis as unknown as { gBrowser?: { tabContainer?: EventTarget } }
      ).gBrowser;
      tabContainer = gBrowser?.tabContainer ?? null;
      tabContainer?.addEventListener("TabSelect", onTabSelect);
    } catch (error) {
      console.debug("[BrandEnforcer] TabSelect listener skipped:", error);
    }

    let cleanedUp = false;
    const cleanup = () => {
      if (cleanedUp) return;
      cleanedUp = true;
      for (const id of timers) {
        clearTimeout(id);
      }
      timers.clear();
      titleObserver?.disconnect();
      domObserver?.disconnect();
      doc.removeEventListener("popupshowing", onPopupOrViewShowing, true);
      doc.removeEventListener("popupshown", onPopupOrViewShowing, true);
      doc.removeEventListener("ViewShowing", onPopupOrViewShowing, true);
      doc.removeEventListener("DOMMenuBarActive", onMenuBarActive, true);
      tabContainer?.removeEventListener("TabSelect", onTabSelect);
      globalThis.removeEventListener?.("unload", cleanup);
    };
    globalThis.addEventListener?.("unload", cleanup, { once: true });
    onCleanup(cleanup);
  }
}
