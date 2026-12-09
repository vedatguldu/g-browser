/* -*- indent-tabs-mode: nil; js-indent-level: 2 -*-
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

import moonIcon from "./icons/moon.svg?inline";
import i18next from "i18next";
import { createSignal, onCleanup } from "solid-js";
import { addI18nObserver } from "#i18n/config-browser-chrome.ts";
import {
  readSmartDarkModeSnapshot,
  SMART_DARK_PREFS,
} from "./dark-mode-state.ts";

export function SmartDarkModeButton() {
  const [label, setLabel] = createSignal(
    i18next.t("smart-dark-mode.tooltip", {
      defaultValue: "G-Browser Akıllı Karanlık Mod",
    }),
  );
  const [active, setActive] = createSignal(
    (() => {
      const s = readSmartDarkModeSnapshot();
      return s.enabled || s.followSystem;
    })(),
  );

  const disposeI18n = addI18nObserver(() => {
    setLabel(
      i18next.t("smart-dark-mode.tooltip", {
        defaultValue: "G-Browser Akıllı Karanlık Mod",
      }),
    );
  });
  if (typeof disposeI18n === "function") {
    onCleanup(disposeI18n);
  }

  const prefObs = {
    observe() {
      const s = readSmartDarkModeSnapshot();
      setActive(s.enabled || s.followSystem);
    },
  };
  try {
    Services.prefs.addObserver(SMART_DARK_PREFS.branch, prefObs);
    onCleanup(() => {
      try {
        Services.prefs.removeObserver(SMART_DARK_PREFS.branch, prefObs);
      } catch {
        // Ignore shutdown errors
      }
    });
  } catch {
    // Ignore
  }

  const togglePanel = (e?: Event) => {
    e?.preventDefault();
    e?.stopPropagation();
    // deno-lint-ignore no-explicit-any
    const panel = document?.getElementById("smart-dark-mode-panel") as any;
    const anchor = document?.getElementById("SmartDarkModePageAction");
    if (panel && anchor) {
      if (panel.state === "open" || panel.state === "showing") {
        panel.hidePopup();
      } else {
        panel.openPopup(anchor, "bottomright topright", 0, 0, false, false);
        setTimeout(() => {
          const first = panel.querySelector(
            "button:not([disabled]), input:not([disabled])",
          ) as HTMLElement | null;
          first?.focus();
        }, 80);
      }
    }
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
      e.preventDefault();
      e.stopPropagation();
      togglePanel();
    }
  };

  return (
    <xul:hbox
      id="SmartDarkModePageAction"
      class="urlbar-page-action"
      style={{ "list-style-image": `url("${moonIcon}")` }}
      data-active={active() ? "true" : "false"}
      title={label()}
      role="button"
      tabindex="0"
      aria-haspopup="dialog"
      aria-expanded="false"
      aria-pressed={active() ? "true" : "false"}
      aria-label={label()}
      popup="smart-dark-mode-panel"
      onClick={togglePanel}
      onKeyDown={handleKeyDown}
    >
      <xul:image
        id="SmartDarkModePageAction-image"
        class="urlbar-icon"
        role="presentation"
        aria-hidden="true"
      />
    </xul:hbox>
  );
}
